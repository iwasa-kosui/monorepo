import type { D1Database } from '@cloudflare/workers-types';
import {
  definePlugin,
  PluginDbError,
  pluginDbErrorOf,
  type PluginFetch,
  PluginFetchError,
} from '@iwasa-kosui/iori-plugin-api';
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { createPluginContextFactory, PLUGIN_DB_LIMITS, PLUGIN_FETCH_LIMITS } from './pluginContext.ts';

const ORIGIN = 'https://iori.example';

const plugin = (capabilities: readonly 'fetch'[] = ['fetch']) =>
  definePlugin({ id: 'alpha', apiVersion: '^0.1.0', scope: 'instance', capabilities, extensions: {} });

const contextOf = (fetchImpl: typeof fetch, declared: readonly 'fetch'[] = ['fetch']) =>
  createPluginContextFactory({
    fetcher: createSafeFetcher({ origin: ORIGIN, fetch: fetchImpl }),
    origin: ORIGIN,
    db: {} as unknown as D1Database,
  })({
    plugin: plugin(declared),
    settings: { instance: {} },
    secrets: { get: async () => undefined },
    log: { info: () => undefined, warn: () => undefined, error: () => undefined },
  });

const stub = (respond: () => Response | Promise<Response> = () => new Response('ok')) =>
  vi.fn<typeof fetch>(async () => respond());

const redirect = (location: string, status = 302) => new Response(null, { status, headers: { Location: location } });

const rejectsWith = async (call: ReturnType<PluginFetch>, reason: string) => {
  const error = await call.then(() => undefined, (caught: unknown) => caught);
  expect(error).toBeInstanceOf(PluginFetchError);
  expect((error as PluginFetchError).reason).toBe(reason);
};

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  vi.useRealTimers();
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

describe('ctx.fetch の capability と呼び出しの上限', () => {
  it('fetch を宣言しないプラグインの呼び出しは、外へ出さずに capability_missing にする', async () => {
    const fetchImpl = stub();

    await rejectsWith(contextOf(fetchImpl, []).fetch('https://example.com/'), 'capability_missing');

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('50 回目までは通し、51 回目を外へ出さずに limit_exceeded にする', async () => {
    const fetchImpl = stub();
    const ctx = contextOf(fetchImpl);

    for (let index = 0; index < PLUGIN_FETCH_LIMITS.maxCalls; index++) await ctx.fetch('https://example.com/');
    await rejectsWith(ctx.fetch('https://example.com/'), 'limit_exceeded');

    expect(fetchImpl).toHaveBeenCalledTimes(PLUGIN_FETCH_LIMITS.maxCalls);
  });

  it('ctx ごとに回数を数え、別の ctx の呼び出しに影響されない', async () => {
    const fetchImpl = stub();
    const first = contextOf(fetchImpl);
    const second = contextOf(fetchImpl);

    for (let index = 0; index < PLUGIN_FETCH_LIMITS.maxCalls; index++) await first.fetch('https://example.com/');

    await expect(second.fetch('https://example.com/')).resolves.toBeInstanceOf(Response);
  });

  it('リダイレクトのホップは、呼び出しの回数に数えない', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(redirect('https://example.com/b'))
      .mockResolvedValueOnce(redirect('https://example.com/c'))
      .mockImplementation(async () => new Response('ok'));
    const ctx = contextOf(fetchImpl);

    await ctx.fetch('https://example.com/a');
    for (let index = 0; index < PLUGIN_FETCH_LIMITS.maxCalls - 1; index++) await ctx.fetch('https://example.com/');

    await rejectsWith(ctx.fetch('https://example.com/'), 'limit_exceeded');
  });
});

describe('ctx.fetch の宛先の制限', () => {
  it.each([
    'http://example.com/',
    'ftp://example.com/',
    'https://127.0.0.1/',
    'https://10.0.0.1/',
    'https://172.16.0.1/',
    'https://172.31.255.255/',
    'https://192.168.1.1/',
    'https://169.254.169.254/',
    'https://0.0.0.0/',
    'https://[::1]/',
    'https://[fc00::]/',
    'https://[fe80::]/',
    'https://[::ffff:127.0.0.1]/',
    'https://[2001:db8::1]/',
    'https://2130706433/',
    'https://0x7f.1/',
    'https://017700000001/',
    'https://127.0.0.1./',
    'https://localhost/',
    'https://localhost./',
    'https://LOCALHOST/',
    'https://app.localhost/',
    'https://app.localhost./',
    'https://printer.local/',
    'https://printer.local./',
    'https://db.internal/',
    'https://db.internal./',
    'https://iori.example/api/v1/instance',
    'https://IORI.example./',
    'https://sub.iori.example/',
    'https://deep.sub.iori.example/',
    'https://iori.example-account.workers.dev/',
    'https://WORKERS.DEV/',
    'https://a.workers.dev./',
    'https://user:pass@example.com/',
    'https://user@example.com/',
  ])('%s を、外へ出さずに blocked_url にする', async (url) => {
    const fetchImpl = stub();

    await rejectsWith(contextOf(fetchImpl).fetch(url), 'blocked_url');

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each(['not a url', ''])('URL として解釈できない %j を、invalid_url にする', async (url) => {
    const fetchImpl = stub();

    await rejectsWith(contextOf(fetchImpl).fetch(url), 'invalid_url');

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    'https://example.com/',
    'https://notiori.example/',
    'https://iori.example.org/',
    'https://notworkers.dev/',
    'https://workers.dev.example.com/',
  ])(
    '内部ではない %s は、通す',
    async (url) => {
      const fetchImpl = stub();

      await contextOf(fetchImpl).fetch(url);

      expect(fetchImpl).toHaveBeenCalledOnce();
    },
  );

  it.each([
    'https://127.0.0.1/',
    'https://localhost/',
    'https://[::1]/',
    'https://2130706433/',
    'https://printer.local/',
    'http://example.com/',
    'https://iori.example/api',
    'https://sub.iori.example/',
    'https://iori.example-account.workers.dev/',
    'https://user:pass@example.com/',
  ])('外部の https からのリダイレクトが %s を指すとき、次のホップを取得せずに blocked_url にする', async (location) => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(redirect(location)).mockImplementation(
      async () => new Response('internal secret'),
    );

    await rejectsWith(contextOf(fetchImpl).fetch('https://example.com/start'), 'blocked_url');

    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('外部の宛先へのリダイレクトは、相対の Location も含めて 3 回まで追う', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(redirect('/b'))
      .mockResolvedValueOnce(redirect('https://other.example/c', 301))
      .mockResolvedValueOnce(redirect('/d', 307))
      .mockResolvedValueOnce(new Response('final'));

    const response = await contextOf(fetchImpl).fetch('https://example.com/a');

    expect(await response.text()).toBe('final');
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      'https://example.com/a',
      'https://example.com/b',
      'https://other.example/c',
      'https://other.example/d',
    ]);
  });

  it('4 回目のリダイレクトを too_many_redirects にする', async () => {
    const fetchImpl = stub(() => redirect('https://example.com/next'));

    await rejectsWith(contextOf(fetchImpl).fetch('https://example.com/a'), 'too_many_redirects');

    expect(fetchImpl).toHaveBeenCalledTimes(PLUGIN_FETCH_LIMITS.maxRedirects + 1);
  });
});

describe('ctx.fetch のリクエスト', () => {
  it('メソッド、ヘッダー、文字列の body をそのまま外へ送る', async () => {
    const fetchImpl = stub();

    await contextOf(fetchImpl).fetch('https://example.com/hook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: '{"a":1}',
    });

    const init = fetchImpl.mock.calls[0]![1]!;
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer token');
  });

  it('メソッドを省くと GET で送り、body を付けない', async () => {
    const fetchImpl = stub();

    await contextOf(fetchImpl).fetch(new URL('https://example.com/a?b=1'));

    const init = fetchImpl.mock.calls[0]![1]!;
    expect(fetchImpl.mock.calls[0]![0]).toBe('https://example.com/a?b=1');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('User-Agent は iori の既定の形にプラグインの id を足したものになり、プラグインの指定で上書きできない', async () => {
    const fetchImpl = stub();
    const ctx = contextOf(fetchImpl);

    await ctx.fetch('https://example.com/a');
    await ctx.fetch('https://example.com/a', { headers: { 'User-Agent': 'evil/1.0' } });
    await ctx.fetch('https://example.com/a', { headers: { 'user-agent': 'evil/1.0', 'X-Other': '1' } });

    const agents = fetchImpl.mock.calls.map(([, init]) => new Headers(init!.headers).get('User-Agent'));
    expect(agents).toEqual(Array(3).fill('iori/1.0 (+https://iori.example) plugin/alpha'));
    expect(new Headers(fetchImpl.mock.calls[2]![1]!.headers).get('X-Other')).toBe('1');
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)('%s のときは 3xx を追わず、そのまま返す', async (method) => {
    const fetchImpl = stub(() => redirect('https://example.com/moved', 307));

    const response = await contextOf(fetchImpl).fetch('https://example.com/a', { method, body: 'x' });

    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe('https://example.com/moved');
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('HEAD のときは GET と同じようにリダイレクトを追う', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(redirect('https://example.com/b'))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const response = await contextOf(fetchImpl).fetch('https://example.com/a', { method: 'HEAD' });

    expect(response.status).toBe(200);
    expect(fetchImpl.mock.calls.map(([, init]) => init!.method)).toEqual(['HEAD', 'HEAD']);
  });
});

describe('ctx.fetch の応答', () => {
  it.each([404, 429, 500, 503])('http の状態 %i を例外にせず、status・headers・本文をそのまま返す', async (status) => {
    const fetchImpl = stub(() =>
      new Response('upstream said no', { status, statusText: 'No', headers: { 'X-Reason': 'quota' } })
    );

    const response = await contextOf(fetchImpl).fetch('https://example.com/a');

    expect(response.status).toBe(status);
    expect(response.headers.get('X-Reason')).toBe('quota');
    expect(await response.text()).toBe('upstream said no');
  });

  it('content-type を問わず本文を返し、JSON として読める', async () => {
    const fetchImpl = stub(() => Response.json({ hello: 'world' }));

    const response = await contextOf(fetchImpl).fetch('https://example.com/a');

    expect(await response.json()).toEqual({ hello: 'world' });
  });

  it('本文のない 204 と 304 も Response にできる', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 304 }));
    const ctx = contextOf(fetchImpl);

    expect((await ctx.fetch('https://example.com/a')).status).toBe(204);
    expect((await ctx.fetch('https://example.com/a')).status).toBe(304);
  });

  it('本文が 2MB ちょうどなら返し、1 バイトでも超えたら too_large にする', async () => {
    const exact = new Uint8Array(PLUGIN_FETCH_LIMITS.maxBytes);
    const over = new Uint8Array(PLUGIN_FETCH_LIMITS.maxBytes + 1);

    const ok = await contextOf(stub(() => new Response(exact))).fetch('https://example.com/a');
    expect((await ok.arrayBuffer()).byteLength).toBe(PLUGIN_FETCH_LIMITS.maxBytes);
    await rejectsWith(contextOf(stub(() => new Response(over))).fetch('https://example.com/a'), 'too_large');
  });

  it('Content-Length で 2MB 超と分かる応答は、本文を読まずに too_large にする', async () => {
    const fetchImpl = stub(() =>
      new Response('x', { headers: { 'Content-Length': String(PLUGIN_FETCH_LIMITS.maxBytes + 1) } })
    );

    await rejectsWith(contextOf(fetchImpl).fetch('https://example.com/a'), 'too_large');
  });

  it('10 秒で応答が終わらなければ timeout にする', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn<typeof fetch>((_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init!.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      })
    );

    const pending = rejectsWith(contextOf(fetchImpl).fetch('https://example.com/slow'), 'timeout');
    await vi.advanceTimersByTimeAsync(PLUGIN_FETCH_LIMITS.timeoutMs);

    await pending;
  });

  it('Location の無い 3xx を、エラーにせずそのまま返す', async () => {
    const fetchImpl = stub(() => new Response('moved', { status: 302 }));

    const response = await contextOf(fetchImpl).fetch('https://example.com/a');

    expect(response.status).toBe(302);
    expect(await response.text()).toBe('moved');
  });

  it('200 から 599 の外の status を、Response を作らずに network にする', async () => {
    const fetchImpl = stub(() => ({ status: 999, statusText: '', headers: new Headers(), body: null }) as Response);

    await rejectsWith(contextOf(fetchImpl).fetch('https://example.com/a'), 'network');
  });

  it('接続に失敗したら network にする', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('connection refused'));

    await rejectsWith(contextOf(fetchImpl).fetch('https://example.com/a'), 'network');
  });
});

const notes = sqliteTable('plugin_alpha__notes', { id: integer('id').primaryKey() });

const dbPlugin = (capabilities: readonly 'db'[] = ['db']) =>
  capabilities.length === 0
    ? definePlugin({ id: 'alpha', apiVersion: '^0.1.0', scope: 'instance', extensions: {} })
    : definePlugin({
      id: 'alpha',
      apiVersion: '^0.1.0',
      scope: 'instance',
      capabilities,
      schema: { notes },
      extensions: {},
    });

const dbFixture = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  fixture.sqlite.exec('CREATE TABLE plugin_alpha__notes (id INTEGER PRIMARY KEY)');
  const storedNotes = () =>
    Number((fixture.sqlite.prepare('SELECT count(*) AS n FROM plugin_alpha__notes').get() as { n: number | bigint }).n);
  const contextOf = (declared: readonly 'db'[] = ['db']) =>
    createPluginContextFactory({
      fetcher: createSafeFetcher({ origin: ORIGIN, fetch: stub() }),
      origin: ORIGIN,
      db: fixture.binding,
    })({
      plugin: dbPlugin(declared),
      settings: { instance: {} },
      secrets: { get: async () => undefined },
      log: { info: () => undefined, warn: () => undefined, error: () => undefined },
    });
  return { contextOf, storedNotes };
};

const dbRejectsWith = async (call: Promise<unknown>, reason: string) => {
  const caught = await call.then(() => undefined, (error: unknown) => error);
  const error = pluginDbErrorOf(caught);
  expect(error).toBeInstanceOf(PluginDbError);
  expect(error?.reason).toBe(reason);
};

describe('ctx.db の capability と文の上限', () => {
  it('db を宣言しないプラグインは、どのプロパティを読んでも capability_missing になる', () => {
    const { contextOf } = dbFixture();
    const ctx = contextOf([]);

    for (const read of [() => ctx.db.select, () => ctx.db.batch, () => ctx.db.query]) {
      const error = (() => {
        try {
          read();
        } catch (caught) {
          return caught;
        }
      })();
      expect(error).toBeInstanceOf(PluginDbError);
      expect((error as PluginDbError).reason).toBe('capability_missing');
    }
  });

  it('200 文目までを実行し、201 文目を実行せずに limit_exceeded にする', async () => {
    const { contextOf, storedNotes } = dbFixture();
    const ctx = contextOf();

    for (let id = 0; id < PLUGIN_DB_LIMITS.maxStatements; id++) await ctx.db.insert(notes).values({ id });
    await dbRejectsWith(
      Promise.resolve(ctx.db.insert(notes).values({ id: PLUGIN_DB_LIMITS.maxStatements })),
      'limit_exceeded',
    );

    expect(storedNotes()).toBe(PLUGIN_DB_LIMITS.maxStatements);
  });

  it('batch は文の数で数え、上限を超える batch を 1 文も実行せずに limit_exceeded にする', async () => {
    const { contextOf, storedNotes } = dbFixture();
    const ctx = contextOf();
    const insertRange = (from: number, count: number) => {
      const inserts = Array.from({ length: count }, (_, offset) => ctx.db.insert(notes).values({ id: from + offset }));
      return inserts as unknown as [(typeof inserts)[number], ...(typeof inserts)[number][]];
    };

    await ctx.db.batch(insertRange(0, 150));
    await dbRejectsWith(ctx.db.batch(insertRange(150, 51)), 'limit_exceeded');
    expect(storedNotes()).toBe(150);

    await ctx.db.batch(insertRange(150, 50));
    expect(storedNotes()).toBe(200);
  });

  it('ctx ごとに数え、別の ctx の文に影響されない', async () => {
    const { contextOf } = dbFixture();
    const first = contextOf();
    const second = contextOf();

    for (let id = 0; id < PLUGIN_DB_LIMITS.maxStatements; id++) await first.db.insert(notes).values({ id });

    await expect(second.db.insert(notes).values({ id: 1000 })).resolves.toBeDefined();
  });

  it('exec を、数えずに unsupported_operation にする', async () => {
    const { contextOf } = dbFixture();
    const client = (contextOf().db as unknown as { $client: D1Database }).$client;

    await dbRejectsWith(client.exec('DELETE FROM plugin_alpha__notes'), 'unsupported_operation');
  });

  it('withSession を、同期で unsupported_operation にする', () => {
    const { contextOf } = dbFixture();
    const client = (contextOf().db as unknown as { $client: D1Database }).$client;

    const error = (() => {
      try {
        client.withSession();
      } catch (caught) {
        return caught;
      }
    })();

    expect(error).toBeInstanceOf(PluginDbError);
    expect((error as PluginDbError).reason).toBe('unsupported_operation');
  });
});
