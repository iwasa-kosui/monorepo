import {
  type IoriPlugin,
  type PluginFetch,
  PluginFetchError,
  type PluginFetchErrorReason,
  type PluginLogger,
  type PluginRouteContext,
  type PluginSecrets,
  type PluginSettings,
} from '@iwasa-kosui/iori-plugin-api';

import { type SafeFetcher, type SafeFetchErrorReason, safeFetchUserAgent } from '../adaptor/http/safeFetch.ts';

export const PLUGIN_FETCH_LIMITS = {
  timeoutMs: 10 * 1000,
  maxBytes: 2 * 1024 * 1024,
  maxRedirects: 3,
  maxCalls: 50,
} as const;

const NULL_BODY_STATUSES: ReadonlySet<number> = new Set([101, 204, 205, 304]);

export type PluginContextDeps = Readonly<{
  fetcher: SafeFetcher;
  origin: string;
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

export const createPluginContextFactory = (deps: PluginContextDeps): PluginContextFactory => (input) => ({
  plugin: { id: input.plugin.id },
  ...(input.actor === undefined ? {} : { actor: input.actor }),
  settings: input.settings,
  secrets: input.secrets,
  log: input.log,
  fetch: createPluginFetch(deps, input.plugin),
});
