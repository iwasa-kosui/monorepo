import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import {
  type IoriPlugin,
  type PluginDb,
  PluginDbError,
  type PluginFetch,
  PluginFetchError,
  type PluginFetchErrorReason,
  type PluginLogger,
  type PluginRouteContext,
  type PluginSecrets,
  type PluginSettings,
} from '@iwasa-kosui/iori-plugin-api';
import { drizzle } from 'drizzle-orm/d1';

import { type SafeFetcher, type SafeFetchErrorReason, safeFetchUserAgent } from '../adaptor/http/safeFetch.ts';

export const PLUGIN_FETCH_LIMITS = {
  timeoutMs: 10 * 1000,
  maxBytes: 2 * 1024 * 1024,
  maxRedirects: 3,
  maxCalls: 50,
} as const;

export const PLUGIN_DB_LIMITS = {
  maxStatements: 200,
} as const;

const NULL_BODY_STATUSES: ReadonlySet<number> = new Set([101, 204, 205, 304]);

export type PluginContextDeps = Readonly<{
  fetcher: SafeFetcher;
  origin: string;
  db: D1Database;
}>;

export type PluginBaseContext = PluginRouteContext;

export type PluginContextInput = Readonly<{
  plugin: IoriPlugin;
  actor?: Readonly<{ id: string; username: string }> | undefined;
  settings: PluginSettings;
  secrets: PluginSecrets;
  log: PluginLogger;
}>;

export type PluginContextFactory = (input: PluginContextInput) => PluginBaseContext;

const normalizedHost = (hostname: string): string => hostname.toLowerCase().replace(/\.$/, '');

const originHostOf = (origin: string): string | undefined => {
  try {
    return normalizedHost(new URL(origin).hostname);
  } catch {
    return undefined;
  }
};

export const pluginFetchBlockedReason = (url: URL, originHost: string | undefined): string | undefined => {
  if (url.username !== '' || url.password !== '') return 'credentials in the URL are not allowed';
  const host = normalizedHost(url.hostname);
  if (host === 'workers.dev' || host.endsWith('.workers.dev')) return 'workers.dev is not allowed';
  if (originHost === undefined) return undefined;
  if (host === originHost || host.endsWith(`.${originHost}`)) return 'the instance itself is not allowed';
  return undefined;
};

const fetchErrorReasonOf = (reason: SafeFetchErrorReason): PluginFetchErrorReason =>
  reason === 'http_status' || reason === 'unsupported_content_type' ? 'network' : reason;

const withoutUserAgent = (headers: Readonly<Record<string, string>> | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(headers ?? {}).filter(([name]) => name.toLowerCase() !== 'user-agent'));

const createPluginFetch = (deps: PluginContextDeps, plugin: IoriPlugin): PluginFetch => {
  const declared = plugin.capabilities?.includes('fetch') === true;
  const userAgent = `${safeFetchUserAgent(deps.origin)} plugin/${plugin.id}`;
  const originHost = originHostOf(deps.origin);
  let calls = 0;
  return async (url, init) => {
    if (!declared) {
      throw new PluginFetchError(
        'capability_missing',
        'The plugin must declare the "fetch" capability to use ctx.fetch.',
      );
    }
    calls += 1;
    if (calls > PLUGIN_FETCH_LIMITS.maxCalls) {
      throw new PluginFetchError(
        'limit_exceeded',
        `ctx.fetch can be called up to ${PLUGIN_FETCH_LIMITS.maxCalls} times per invocation.`,
      );
    }
    const fetched = await deps.fetcher.fetchResponse(String(url), {
      timeoutMs: PLUGIN_FETCH_LIMITS.timeoutMs,
      maxBytes: PLUGIN_FETCH_LIMITS.maxBytes,
      maxRedirects: PLUGIN_FETCH_LIMITS.maxRedirects,
      method: init?.method ?? 'GET',
      headers: { ...withoutUserAgent(init?.headers), 'User-Agent': userAgent },
      ...(init?.body === undefined ? {} : { body: init.body }),
      rejectUrl: (target) => pluginFetchBlockedReason(target, originHost),
    });
    if (!fetched.ok) throw new PluginFetchError(fetchErrorReasonOf(fetched.err.reason), fetched.err.message);
    const { status, statusText, headers, bytes } = fetched.val;
    if (status < 200 || status > 599) {
      throw new PluginFetchError('network', `The response has an unsupported status ${status}.`);
    }
    return new Response(NULL_BODY_STATUSES.has(status) ? null : bytes, { status, statusText, headers });
  };
};

const createPluginD1Client = (db: D1Database): D1Database => {
  const originals = new WeakMap<object, D1PreparedStatement>();
  let statements = 0;

  const count = (additional: number): void => {
    if (statements + additional > PLUGIN_DB_LIMITS.maxStatements) {
      throw new PluginDbError(
        'limit_exceeded',
        `ctx.db can run up to ${PLUGIN_DB_LIMITS.maxStatements} statements per invocation.`,
      );
    }
    statements += additional;
  };

  const wrapStatement = (original: D1PreparedStatement): D1PreparedStatement => {
    const wrapped = {
      bind: (...values: unknown[]) => wrapStatement(original.bind(...values)),
      first: async (...args: unknown[]) => {
        count(1);
        return Reflect.apply(original.first, original, args) as unknown;
      },
      all: async () => {
        count(1);
        return original.all();
      },
      run: async () => {
        count(1);
        return original.run();
      },
      raw: async (...args: unknown[]) => {
        count(1);
        return Reflect.apply(original.raw, original, args) as unknown;
      },
    } as unknown as D1PreparedStatement;
    originals.set(wrapped, original);
    return wrapped;
  };

  const unsupported = (name: string) => (): never => {
    throw new PluginDbError('unsupported_operation', `ctx.db does not support ${name}.`);
  };
  const unsupportedAsync = (name: string) => async () => {
    unsupported(name)();
  };

  return new Proxy(db, {
    get: (target, key) => {
      if (key === 'prepare') return (query: string) => wrapStatement(target.prepare(query));
      if (key === 'batch') {
        return async (batched: ReadonlyArray<D1PreparedStatement>) => {
          count(batched.length);
          return target.batch(batched.map((statement) => originals.get(statement) ?? statement));
        };
      }
      if (key === 'exec' || key === 'dump') return unsupportedAsync(String(key));
      if (key === 'withSession') return unsupported(String(key));
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
};

const createPluginDb = (deps: PluginContextDeps, plugin: IoriPlugin): PluginDb => {
  if (plugin.capabilities?.includes('db') !== true) {
    return new Proxy({}, {
      get: () => {
        throw new PluginDbError(
          'capability_missing',
          'The plugin must declare the "db" capability to use ctx.db.',
        );
      },
    }) as PluginDb;
  }
  return drizzle(createPluginD1Client(deps.db), { schema: plugin.schema ?? {} }) as unknown as PluginDb;
};

export const createPluginContextFactory = (deps: PluginContextDeps): PluginContextFactory => (input) => ({
  plugin: { id: input.plugin.id },
  ...(input.actor === undefined ? {} : { actor: input.actor }),
  settings: input.settings,
  secrets: input.secrets,
  log: input.log,
  fetch: createPluginFetch(deps, input.plugin),
  db: createPluginDb(deps, input.plugin),
});
