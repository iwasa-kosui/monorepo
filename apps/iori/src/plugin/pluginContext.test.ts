import type { D1Database } from '@cloudflare/workers-types';
import {
  definePlugin,
  PluginCoreError,
  PluginDbError,
  pluginDbErrorOf,
  type PluginFetch,
  PluginFetchError,
} from '@iwasa-kosui/iori-plugin-api';
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMastodonSeed, SEED_ORIGIN } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import {
  createPluginContextFactory,
  PLUGIN_CORE_LIMITS,
  PLUGIN_DB_LIMITS,
  PLUGIN_FETCH_LIMITS,
} from './pluginContext.ts';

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

const coreFixture = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const contextOf = (
    options: Readonly<{
      scope?: 'instance' | 'actor';
      declared?: boolean;
      actor?: Readonly<{ actorId: string; username: string }>;
    }> = {},
  ) =>
    createPluginContextFactory({
      fetcher: createSafeFetcher({ origin: SEED_ORIGIN, fetch: stub() }),
      origin: SEED_ORIGIN,
      db: fixture.binding,
    })({
      plugin: definePlugin({
        id: 'alpha',
        apiVersion: '^0.1.0',
        scope: options.scope ?? 'actor',
        capabilities: options.declared === false ? [] : ['core.read'],
        extensions: {},
      }),
      ...(options.actor === undefined
        ? {}
        : { actor: { id: options.actor.actorId, username: options.actor.username } }),
      settings: { instance: {} },
      secrets: { get: async () => undefined },
      log: { info: () => undefined, warn: () => undefined, error: () => undefined },
    });
  return { seed, contextOf };
};

const coreRejectsWith = async (call: Promise<unknown>, reason: string) => {
  const error = await call.then(() => undefined, (caught: unknown) => caught);
  expect(error).toBeInstanceOf(PluginCoreError);
  expect((error as PluginCoreError).reason).toBe(reason);
};

const idsOf = (posts: ReadonlyArray<{ id: string }>) => posts.map((post) => post.id);

describe('ctx.core の capability と呼び出しの上限', () => {
  it('core.read を宣言しないプラグインは、どのプロパティを読んでも capability_missing になる', () => {
    const { contextOf } = coreFixture();
    const ctx = contextOf({ declared: false });

    for (const read of [() => ctx.core.getPosts, () => ctx.core.getThread, () => ctx.core.getHomeTimeline]) {
      const error = (() => {
        try {
          read();
        } catch (caught) {
          return caught;
        }
      })();
      expect(error).toBeInstanceOf(PluginCoreError);
      expect((error as PluginCoreError).reason).toBe('capability_missing');
    }
  });

  it('50 回目までを通し、51 回目を limit_exceeded にする。別の ctx には影響しない', async () => {
    const { contextOf } = coreFixture();
    const ctx = contextOf();

    for (let index = 0; index < PLUGIN_CORE_LIMITS.maxCalls; index++) await ctx.core.getPosts([]);
    await coreRejectsWith(ctx.core.getPosts([]), 'limit_exceeded');

    await expect(contextOf().core.getPosts([])).resolves.toEqual([]);
  });

  it('getPosts は 40 件までの postIds を通し、41 件を limit_exceeded にする', async () => {
    const { seed, contextOf } = coreFixture();
    const ctx = contextOf();
    const ids = Array.from({ length: PLUGIN_CORE_LIMITS.maxPostIds + 1 }, () => seed.uuid());

    await expect(ctx.core.getPosts(ids.slice(0, PLUGIN_CORE_LIMITS.maxPostIds))).resolves.toEqual([]);
    await coreRejectsWith(ctx.core.getPosts(ids), 'limit_exceeded');
  });
});

describe('ctx.core の getPosts と getThread の閲覧者', () => {
  const setup = () => {
    const t = coreFixture();
    const me = t.seed.addLocalActor('me');
    const alice = t.seed.addLocalActor('alice');
    const stranger = t.seed.addLocalActor('stranger');
    t.seed.addFollow(me.actorId, alice.actorId);
    const publicPost = t.seed.addLocalPost(alice, 1_000, { visibility: 'public' });
    const unlistedPost = t.seed.addLocalPost(alice, 2_000, { visibility: 'unlisted' });
    const privatePost = t.seed.addLocalPost(alice, 3_000, { visibility: 'private' });
    const directPost = t.seed.addLocalPost(alice, 4_000, { visibility: 'direct' });
    const strangerPrivate = t.seed.addLocalPost(stranger, 5_000, { visibility: 'private' });
    const all = [publicPost, unlistedPost, privatePost, directPost, strangerPrivate].map((post) => post.postId);
    return { ...t, me, alice, publicPost, unlistedPost, privatePost, directPost, strangerPrivate, all };
  };

  it('scope が actor のプラグインは、ctx.actor がフォローするアクターの private 投稿を読める', async () => {
    const t = setup();
    const ctx = t.contextOf({ actor: t.me });

    const posts = await ctx.core.getPosts(t.all);

    expect(idsOf(posts)).toEqual([t.publicPost, t.unlistedPost, t.privatePost].map((post) => post.postId));
    const thread = await ctx.core.getThread(t.privatePost.postId);
    expect(thread.post?.id).toBe(t.privatePost.postId);
  });

  it('scope が instance のプラグインは、ctx.actor があっても匿名として読み、private と direct を返さない', async () => {
    const t = setup();
    const ctx = t.contextOf({ scope: 'instance', actor: t.me });

    const posts = await ctx.core.getPosts(t.all);

    expect(idsOf(posts)).toEqual([t.publicPost.postId, t.unlistedPost.postId]);
    expect(await ctx.core.getThread(t.privatePost.postId)).toEqual({ post: null, ancestors: [], descendants: [] });
    expect(await ctx.core.getThread(t.directPost.postId)).toEqual({ post: null, ancestors: [], descendants: [] });
  });

  it('actor を持たない呼び出しは、scope が actor でも匿名として読む', async () => {
    const t = setup();
    const ctx = t.contextOf({ scope: 'actor' });

    const posts = await ctx.core.getPosts(t.all);

    expect(idsOf(posts)).toEqual([t.publicPost.postId, t.unlistedPost.postId]);
  });

  it('匿名のスレッドは、祖先と子孫からも private と direct を除く', async () => {
    const t = setup();
    const root = t.seed.addLocalPost(t.alice, 10_000, { visibility: 'public' });
    const hiddenReply = t.seed.addLocalPost(t.alice, 11_000, { visibility: 'private', inReplyToUri: root.uri });
    const visibleReply = t.seed.addLocalPost(t.alice, 12_000, { visibility: 'public', inReplyToUri: hiddenReply.uri });
    t.seed.addLocalPost(t.alice, 13_000, { visibility: 'direct', inReplyToUri: root.uri });

    const anonymous = await t.contextOf({ scope: 'instance' }).core.getThread(visibleReply.postId);
    const rootThread = await t.contextOf({ scope: 'instance' }).core.getThread(root.postId);
    const viewer = await t.contextOf({ actor: t.me }).core.getThread(visibleReply.postId);

    expect(anonymous.post?.id).toBe(visibleReply.postId);
    expect(idsOf(anonymous.ancestors)).toEqual([root.postId]);
    expect(idsOf(rootThread.descendants)).toEqual([visibleReply.postId]);
    expect(idsOf(viewer.ancestors)).toEqual([root.postId, hiddenReply.postId]);
  });

  it('scope が actor のプラグインは、宛先に含まれない direct 投稿と、フォローしていない相手の private 投稿を getPosts と getThread で読めない', async () => {
    const t = setup();
    const ctx = t.contextOf({ actor: t.me });
    const hidden = [t.directPost, t.strangerPrivate];

    expect(await ctx.core.getPosts(hidden.map((post) => post.postId))).toEqual([]);
    for (const post of hidden) {
      expect(await ctx.core.getThread(post.postId)).toEqual({ post: null, ancestors: [], descendants: [] });
    }
  });

  it('スレッドの祖先と子孫から、ミュートとブロックをしたアクターの投稿を除き、起点の投稿は除かない', async () => {
    const t = setup();
    const mutedAuthor = t.seed.addLocalActor('muted');
    const blockedAuthor = t.seed.addLocalActor('blocked');
    t.seed.addMute(t.me.userId, mutedAuthor.actorId);
    t.seed.addBlock(t.me.userId, blockedAuthor.actorId);
    const mutedRoot = t.seed.addLocalPost(mutedAuthor, 10_000);
    const middle = t.seed.addLocalPost(t.alice, 11_000, { inReplyToUri: mutedRoot.uri });
    const mutedReply = t.seed.addLocalPost(mutedAuthor, 12_000, { inReplyToUri: middle.uri });
    t.seed.addLocalPost(blockedAuthor, 13_000, { inReplyToUri: middle.uri });
    const keptReply = t.seed.addLocalPost(t.alice, 14_000, { inReplyToUri: middle.uri });

    const thread = await t.contextOf({ actor: t.me }).core.getThread(middle.postId);
    const startingFromMuted = await t.contextOf({ actor: t.me }).core.getThread(mutedReply.postId);

    expect(thread.post?.id).toBe(middle.postId);
    expect(idsOf(thread.ancestors)).toEqual([]);
    expect(idsOf(thread.descendants)).toEqual([keptReply.postId]);
    expect(startingFromMuted.post?.id).toBe(mutedReply.postId);
    expect(idsOf(startingFromMuted.ancestors)).toEqual([middle.postId]);
  });

  it('リモートのアクターの投稿の author に、uri と 名前@サーバー名 の acct を持たせる', async () => {
    const t = setup();
    const carol = t.seed.addRemoteActor('carol', 'social.example');
    const post = t.seed.addRemotePost(carol, 6_000, { visibility: 'public' });
    const reply = t.seed.addRemotePost(carol, 7_000, { visibility: 'public', inReplyToUri: post.uri });
    const ctx = t.contextOf({ actor: t.me });
    const expected = {
      actorId: carol.actorId,
      username: 'carol',
      uri: 'https://social.example/users/carol',
      acct: 'carol@social.example',
    };

    const [fromPosts] = await ctx.core.getPosts([post.postId]);
    const thread = await ctx.core.getThread(post.postId);

    expect(fromPosts?.author).toEqual(expected);
    expect(thread.post?.author).toEqual(expected);
    expect(thread.descendants[0]?.id).toBe(reply.postId);
    expect(thread.descendants[0]?.author).toEqual(expected);
  });

  it('username を持たないリモートのアクターの投稿は、getPosts と getThread で例外にせず、username を unknown、acct を null にする', async () => {
    const t = setup();
    const nameless = t.seed.addRemoteActor('dave', 'social.example', null);
    const post = t.seed.addRemotePost(nameless, 6_000, { visibility: 'public' });
    const ctx = t.contextOf({ actor: t.me });
    const expected = {
      actorId: nameless.actorId,
      username: 'unknown',
      uri: 'https://social.example/users/dave',
      acct: null,
    };

    const [fromPosts] = await ctx.core.getPosts([post.postId]);
    const thread = await ctx.core.getThread(post.postId);

    expect(fromPosts?.author).toEqual(expected);
    expect(thread.post?.author).toEqual(expected);
  });

  it('PluginPost は公開の形だけを持ち、内部の項目を含めない', async () => {
    const t = setup();
    t.seed.addImage(t.publicPost.postId, 'https://iori.test/a.png', 'alt');
    t.seed.addLike(t.me.actorId, t.publicPost.postId);

    const [post] = await t.contextOf({ actor: t.me }).core.getPosts([t.publicPost.postId]);

    expect(post).toEqual({
      id: t.publicPost.postId,
      actorId: t.alice.actorId,
      uri: t.publicPost.uri,
      url: null,
      content: `post ${t.publicPost.postId}`,
      visibility: 'public',
      summary: null,
      sensitive: false,
      createdAt: new Date(1_000).toISOString(),
      editedAt: null,
      inReplyToUri: null,
      author: { actorId: t.alice.actorId, username: 'alice', uri: 'https://iori.test/users/alice', acct: 'alice' },
      images: [{ url: 'https://iori.test/a.png', altText: 'alt', mediaType: null }],
      likeCount: 1,
      repostCount: 0,
    });
  });
});

describe('ctx.core の getHomeTimeline', () => {
  const setup = () => {
    const t = coreFixture();
    const me = t.seed.addLocalActor('me');
    const alice = t.seed.addLocalActor('alice');
    const bob = t.seed.addRemoteActor('bob');
    const stranger = t.seed.addLocalActor('stranger');
    t.seed.addFollow(me.actorId, alice.actorId);
    t.seed.addFollow(me.actorId, bob.actorId);
    return { ...t, me, alice, bob, stranger };
  };

  it('actor が無いと actor_required にする。scope が instance のプラグインは、ctx.actor があっても同じ', async () => {
    const t = setup();

    await coreRejectsWith(t.contextOf({ scope: 'actor' }).core.getHomeTimeline(), 'actor_required');
    await coreRejectsWith(t.contextOf({ scope: 'instance', actor: t.me }).core.getHomeTimeline(), 'actor_required');
  });

  it('自分とフォロー中のアクターの投稿を新しい順に返し、cursor を olderThan に渡して次のページを読める', async () => {
    const t = setup();
    const mine = t.seed.addLocalPost(t.me, 1_000);
    const followedPrivate = t.seed.addLocalPost(t.alice, 2_000, { visibility: 'private' });
    const remote = t.seed.addRemotePost(t.bob, 3_000, { timeline: true });
    const reposted = t.seed.addLocalPost(t.stranger, 500);
    const repost = t.seed.addRepost(t.bob.actorId, reposted.postId, 4_000);
    t.seed.addLocalPost(t.stranger, 5_000);
    const ctx = t.contextOf({ actor: t.me });

    const first = await ctx.core.getHomeTimeline({ limit: 2 });
    const second = await ctx.core.getHomeTimeline({ limit: 2, olderThan: first[1]!.cursor });
    const third = await ctx.core.getHomeTimeline({ limit: 2, olderThan: second[1]!.cursor });

    expect(first.map((item) => [item.type, item.post.id])).toEqual([
      ['repost', reposted.postId],
      ['post', remote.postId],
    ]);
    expect(first[0]).toMatchObject({
      cursor: repost.repostId,
      repostedBy: {
        actorId: t.bob.actorId,
        username: 'bob',
        uri: 'https://remote.example/users/bob',
        acct: 'bob@remote.example',
      },
    });
    expect(second.map((item) => item.post.id)).toEqual([followedPrivate.postId, mine.postId]);
    expect(third).toEqual([]);
  });

  it('リモートのアクターの投稿の author に、uri と acct を持たせる', async () => {
    const t = setup();
    const remote = t.seed.addRemotePost(t.bob, 3_000, { timeline: true });

    const items = await t.contextOf({ actor: t.me }).core.getHomeTimeline();

    expect(items.map((item) => item.post.id)).toEqual([remote.postId]);
    expect(items[0]?.post.author).toEqual({
      actorId: t.bob.actorId,
      username: 'bob',
      uri: 'https://remote.example/users/bob',
      acct: 'bob@remote.example',
    });
  });

  it('username を持たないリモートのアクターの投稿を、例外にせず username を unknown、acct を null にして返す', async () => {
    const t = setup();
    const nameless = t.seed.addRemoteActor('dave', 'social.example', null);
    t.seed.addFollow(t.me.actorId, nameless.actorId);
    const post = t.seed.addRemotePost(nameless, 3_000, { timeline: true });

    const items = await t.contextOf({ actor: t.me }).core.getHomeTimeline();

    expect(items.map((item) => item.post.id)).toEqual([post.postId]);
    expect(items[0]?.post.author).toEqual({
      actorId: nameless.actorId,
      username: 'unknown',
      uri: 'https://social.example/users/dave',
      acct: null,
    });
  });

  it('username を持たないリモートのアクターのリポストを、repostedBy の username と acct を null、uri を持たせて返す', async () => {
    const t = setup();
    const nameless = t.seed.addRemoteActor('dave', 'social.example', null);
    t.seed.addFollow(t.me.actorId, nameless.actorId);
    const reposted = t.seed.addLocalPost(t.stranger, 500);
    const repost = t.seed.addRepost(nameless.actorId, reposted.postId, 4_000);

    const items = await t.contextOf({ actor: t.me }).core.getHomeTimeline();

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      type: 'repost',
      cursor: repost.repostId,
      repostedBy: {
        actorId: nameless.actorId,
        username: null,
        uri: 'https://social.example/users/dave',
        acct: null,
      },
    });
  });

  it('ミュートとブロックをしたアクターの投稿を除く', async () => {
    const t = setup();
    const mutedAuthor = t.seed.addLocalActor('muted');
    const blockedAuthor = t.seed.addLocalActor('blocked');
    t.seed.addFollow(t.me.actorId, mutedAuthor.actorId);
    t.seed.addFollow(t.me.actorId, blockedAuthor.actorId);
    t.seed.addMute(t.me.userId, mutedAuthor.actorId);
    t.seed.addBlock(t.me.userId, blockedAuthor.actorId);
    t.seed.addLocalPost(mutedAuthor, 1_000);
    t.seed.addLocalPost(blockedAuthor, 2_000);
    const kept = t.seed.addLocalPost(t.alice, 3_000);

    const items = await t.contextOf({ actor: t.me }).core.getHomeTimeline();

    expect(idsOf(items.map((item) => item.post))).toEqual([kept.postId]);
  });

  it('limit を 1 から 40 に丸め、超過を例外にしない', async () => {
    const t = setup();
    for (let index = 0; index < PLUGIN_CORE_LIMITS.maxTimelineLimit + 5; index++) {
      t.seed.addLocalPost(t.alice, 1_000 + index);
    }
    const ctx = t.contextOf({ actor: t.me });

    expect(await ctx.core.getHomeTimeline({ limit: 1000 })).toHaveLength(PLUGIN_CORE_LIMITS.maxTimelineLimit);
    expect(await ctx.core.getHomeTimeline({ limit: 0 })).toHaveLength(1);
    expect(await ctx.core.getHomeTimeline()).toHaveLength(PLUGIN_CORE_LIMITS.defaultTimelineLimit);
    expect(await ctx.core.getHomeTimeline({ limit: Number.NaN })).toHaveLength(PLUGIN_CORE_LIMITS.defaultTimelineLimit);
  });
});
