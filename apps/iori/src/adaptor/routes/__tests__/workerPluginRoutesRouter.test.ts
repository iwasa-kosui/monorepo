import { definePlugin } from '@iwasa-kosui/iori-plugin-api';
import { describe, expect, it, vi } from 'vitest';

import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { createSafeFetcher, type SafeFetcher } from '../../http/safeFetch.ts';
import { setupReadApi } from './helper/mastodonReadHarness.ts';
import { ORIGIN } from './helper/oauthHarness.ts';
import { samplePluginRegistry } from './helper/samplePlugins.ts';

type LogEntry = Readonly<{ pluginId: string; level: string; message: string; fields: unknown }>;

const setup = (registry: PluginRegistry = samplePluginRegistry(), pluginFetcher?: SafeFetcher) => {
  const logs: LogEntry[] = [];
  const t = setupReadApi({
    pluginRegistry: registry,
    ...(pluginFetcher === undefined ? {} : { pluginFetcher }),
    pluginLogger: (pluginId) => {
      const record = (level: string) => (message: string, fields?: unknown) =>
        logs.push({ pluginId, level, message, fields });
      return { info: record('info'), warn: record('warn'), error: record('error') };
    },
  });
  return { ...t, logs };
};

const cookie = (sessionId: string) => ({ Cookie: `sessionId=${sessionId}` });
const post = (headers: Record<string, string>, body: string) => ({
  method: 'POST',
  headers: { Origin: ORIGIN, ...headers },
  body,
});

describe('プラグインのルート', () => {
  describe('auth: public', () => {
    it('認証なしで呼べて、ctx.actor を持たず、ctx.plugin にプラグインの id を渡す', async () => {
      const t = setup();

      const response = await t.request('/plugins/sample-actor/public');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ plugin: 'sample-actor', actor: null });
    });

    it('ログイン中でも、ctx.actor を渡さない', async () => {
      const t = setup();
      const me = await t.signIn();

      const response = await t.request('/plugins/sample-actor/public', { headers: cookie(me.sessionId) });

      expect(await response.json()).toEqual({ plugin: 'sample-actor', actor: null });
    });
  });

  describe('auth: actor', () => {
    it('未ログインを 401 にして、handle を呼ばない', async () => {
      const t = setup();

      const response = await t.request('/plugins/sample-actor/echo', post({}, 'hello'));

      expect(response.status).toBe(401);
    });

    it('セッションではない OAuth トークンを 401 にする', async () => {
      const t = setup();
      const me = await t.signIn('read write');
      await t.request(`/api/iori/v1/plugins/sample-actor/actor-setting`, {
        method: 'PUT',
        headers: { ...me.bearer, 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: true }),
      });

      const response = await t.request('/plugins/sample-actor/echo', post(me.bearer, 'hello'));

      expect(response.status).toBe(401);
    });

    it('プラグインを有効にしていないアクターを 404 にして、有効にすると ctx.actor つきで handle を呼ぶ', async () => {
      const t = setup();
      const me = await t.signIn('read write');

      const before = await t.request('/plugins/sample-actor/echo', post(cookie(me.sessionId), 'hello'));
      await t.request(`/api/iori/v1/plugins/sample-actor/actor-setting`, {
        method: 'PUT',
        headers: { ...me.bearer, 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: true }),
      });
      const after = await t.request('/plugins/sample-actor/echo', post(cookie(me.sessionId), 'hello'));

      expect(before.status).toBe(404);
      expect(after.status).toBe(200);
      expect(await after.json()).toEqual({ actor: { id: me.actorId, username: 'kosui' }, body: 'hello' });
    });

    it('別のオリジンから送られたセッションつきの書き込みを 403 にする', async () => {
      const t = setup();
      const me = await t.signIn();

      const response = await t.request(
        '/plugins/sample-actor/echo',
        { method: 'POST', headers: { Origin: 'https://evil.example', ...cookie(me.sessionId) }, body: 'x' },
      );

      expect(response.status).toBe(403);
    });
  });

  describe('auth: admin', () => {
    it('未ログインを 401、管理者ではないユーザーを 403 にする', async () => {
      const t = setup();
      const member = await t.issueUserToken('read');
      t.seed.addLocalActor('member', member.userId);

      const anonymous = await t.request('/plugins/sample-actor/admin');
      const notAdmin = await t.request('/plugins/sample-actor/admin', { headers: cookie(member.sessionId) });

      expect(anonymous.status).toBe(401);
      expect(notAdmin.status).toBe(403);
    });

    it('管理者のセッションで呼べて、scope が instance のプラグインでも同じ', async () => {
      const t = setup();
      const me = await t.signIn();

      const actorScoped = await t.request('/plugins/sample-actor/admin', { headers: cookie(me.sessionId) });
      const instanceScoped = await t.request('/plugins/sample-instance/admin', { headers: cookie(me.sessionId) });

      expect(actorScoped.status).toBe(200);
      expect(await actorScoped.json()).toEqual({ actor: null });
      expect(instanceScoped.status).toBe(200);
    });
  });

  describe('handle が例外を投げたとき', () => {
    it.each(['boom', 'boom-async'])(
      '/%s は、そのリクエストだけを 500 にして、プラグインの id つきでログを出す',
      async (name) => {
        const t = setup();

        const failed = await t.request(`/plugins/sample-actor/${name}`);
        const other = await t.request('/plugins/sample-actor/public');

        expect(failed.status).toBe(500);
        expect(other.status).toBe(200);
        expect(t.logs).toMatchObject([{ pluginId: 'sample-actor', level: 'error' }]);
      },
    );
  });

  describe('404 にするとき', () => {
    it('存在しないプラグインの id、一致しないパス、一致しない method を 404 にする', async () => {
      const t = setup();

      const unknownPlugin = await t.request('/plugins/nothing/public');
      const unknownPath = await t.request('/plugins/sample-actor/nothing');
      const wrongMethod = await t.request('/plugins/sample-actor/public', {
        method: 'POST',
        headers: { Origin: ORIGIN },
      });
      const trailingSlash = await t.request('/plugins/sample-actor/public/');
      const bare = await t.request('/plugins/sample-actor');

      for (const response of [unknownPlugin, unknownPath, wrongMethod, trailingSlash, bare]) {
        expect(response.status).toBe(404);
      }
    });

    it('path が "/" の route を /plugins/<id> で公開し、末尾にスラッシュを付けた /plugins/<id>/ を 404 にする', async () => {
      const root = definePlugin({
        id: 'rooted',
        apiVersion: '^0.1.0',
        scope: 'instance',
        extensions: { routes: [{ method: 'GET', path: '/', auth: 'public', handle: () => new Response('root') }] },
      });
      const t = setup(PluginRegistry.build([root]));

      const bare = await t.request('/plugins/rooted');
      const slash = await t.request('/plugins/rooted/');

      expect(bare.status).toBe(200);
      expect(await bare.text()).toBe('root');
      expect(slash.status).toBe(404);
    });

    it('検証で除外されたプラグインのルートを 404 にして、残りのプラグインは動き続ける', async () => {
      const broken = definePlugin({
        id: 'broken',
        apiVersion: '^0.1.0',
        scope: 'instance',
        extensions: {
          routes: [{ method: 'GET', path: '/x', auth: 'actor', handle: () => new Response('should not run') }],
        },
      });
      const healthy = definePlugin({
        id: 'healthy',
        apiVersion: '^0.1.0',
        scope: 'instance',
        extensions: { routes: [{ method: 'GET', path: '/x', auth: 'public', handle: () => new Response('ok') }] },
      });
      const registry = PluginRegistry.build([broken, healthy]);
      const t = setup(registry);

      const rejected = await t.request('/plugins/broken/x');
      const kept = await t.request('/plugins/healthy/x');

      expect(registry.rejections.map((rejection) => rejection.pluginId)).toEqual(['broken']);
      expect(rejected.status).toBe(404);
      expect(await kept.text()).toBe('ok');
    });
  });
  describe('ctx.fetch', () => {
    const fetchPlugin = (capabilities: readonly 'fetch'[]) =>
      definePlugin({
        id: 'fetcher',
        apiVersion: '^0.1.0',
        scope: 'instance',
        capabilities,
        extensions: {
          routes: [{
            method: 'GET',
            path: '/fifty',
            auth: 'public',
            handle: async (_request, ctx) => {
              for (let index = 0; index < 50; index++) await ctx.fetch('https://remote.example/a');
              return new Response('done');
            },
          }, {
            method: 'GET',
            path: '/fifty-one',
            auth: 'public',
            handle: async (_request, ctx) => {
              for (let index = 0; index < 51; index++) await ctx.fetch('https://remote.example/a');
              return new Response('done');
            },
          }],
        },
      });
    const fetcherOf = (fetchImpl: typeof fetch) => createSafeFetcher({ origin: ORIGIN, fetch: fetchImpl });

    it('リクエストごとに呼び出しの回数を数え直し、51 回目で 500 にする', async () => {
      const fetchImpl = vi.fn(async () => new Response('remote'));
      const t = setup(PluginRegistry.build([fetchPlugin(['fetch'])]), fetcherOf(fetchImpl as unknown as typeof fetch));

      const first = await t.request('/plugins/fetcher/fifty');
      const second = await t.request('/plugins/fetcher/fifty');
      const over = await t.request('/plugins/fetcher/fifty-one');

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(over.status).toBe(500);
      expect(fetchImpl).toHaveBeenCalledTimes(150);
    });

    it('fetch を宣言しないプラグインの呼び出しを、外へ出さずに 500 にする', async () => {
      const fetchImpl = vi.fn(async () => new Response('remote'));
      const t = setup(PluginRegistry.build([fetchPlugin([])]), fetcherOf(fetchImpl as unknown as typeof fetch));

      const response = await t.request('/plugins/fetcher/fifty');

      expect(response.status).toBe(500);
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  });
});
