import { describe, expect, it } from 'vitest';

import { setupReadApi } from './helper/mastodonReadHarness.ts';
import { samplePluginRegistry } from './helper/samplePlugins.ts';

const path = '/api/iori/v1/plugins';
const settingPath = (pluginId: string) => `${path}/${pluginId}/actor-setting`;

const put = (headers: Record<string, string>, body: unknown) => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const setup = () => setupReadApi({ pluginRegistry: samplePluginRegistry() });

describe('iori のプラグイン API', () => {
  it('GET は認証なしを 401 にする', async () => {
    const t = setup();

    expect((await t.request(path)).status).toBe(401);
  });

  it('GET は scope が actor のプラグインだけを、既定では無効で返す', async () => {
    const t = setup();
    const me = await t.signIn('read');

    const response = await t.request(path, { headers: me.bearer });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      plugins: [{
        id: 'sample-actor',
        enabled: false,
        hasActorSettings: false,
        actorSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
      }],
    });
  });

  it('GET はローカルのアクターを持たないユーザーを 422 にする', async () => {
    const t = setup();
    const issued = await t.issueUserToken('read');

    const response = await t.request(path, { headers: { Authorization: `Bearer ${issued.token}` } });

    expect(response.status).toBe(422);
  });

  it('PUT は有効にして、その状態を GET に反映し、ほかのユーザーには影響しない', async () => {
    const t = setup();
    const me = await t.signIn('read write');
    const member = await t.issueUserToken('read');
    t.seed.addLocalActor('member', member.userId);

    const saved = await t.request(settingPath('sample-actor'), put(me.bearer, { enabled: true }));
    const mine = await t.request(path, { headers: me.bearer });
    const theirs = await t.request(path, { headers: { Authorization: `Bearer ${member.token}` } });

    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ id: 'sample-actor', enabled: true });
    expect(await mine.json()).toEqual({
      plugins: [{
        id: 'sample-actor',
        enabled: true,
        hasActorSettings: false,
        actorSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
      }],
    });
    expect(await theirs.json()).toEqual({
      plugins: [{
        id: 'sample-actor',
        enabled: false,
        hasActorSettings: false,
        actorSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
      }],
    });
  });

  it('PUT は認証なしを 401 にして、read だけの scope を 403 にする。どちらも保存しない', async () => {
    const t = setup();
    const readOnly = await t.signIn('read');

    const anonymous = await t.request(settingPath('sample-actor'), put({}, { enabled: true }));
    const outsideScope = await t.request(settingPath('sample-actor'), put(readOnly.bearer, { enabled: true }));

    expect(anonymous.status).toBe(401);
    expect(outsideScope.status).toBe(403);
    expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
  });

  it.each(['missing', 'sample-instance'])(
    'PUT は登録表に無い、または scope が instance の %s を 404 にする',
    async (id) => {
      const t = setup();
      const me = await t.signIn('write');

      const response = await t.request(settingPath(id), put(me.bearer, { enabled: true }));

      expect(response.status).toBe(404);
      expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
    },
  );

  it.each([{}, { enabled: 'true' }, { enabled: 1 }, { enable: true }])(
    'PUT は不正な本文 %j を 422 にして、保存しない',
    async (body) => {
      const t = setup();
      const me = await t.signIn('write');

      const response = await t.request(settingPath('sample-actor'), put(me.bearer, body));

      expect(response.status).toBe(422);
      expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
    },
  );
});
