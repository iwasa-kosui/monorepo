import { describe, expect, it } from 'vitest';

import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { setupReadApi } from './helper/mastodonReadHarness.ts';
import {
  actorScopedPlugin,
  instanceScopedPlugin,
  requiredSettingsPlugin,
  settingsPlugin,
} from './helper/samplePlugins.ts';

const adminPluginsPath = '/api/iori/v1/admin/plugins';
const instanceSettingsPath = (pluginId: string) => `${adminPluginsPath}/${pluginId}/settings`;
const installationPath = (pluginId: string) => `${adminPluginsPath}/${pluginId}/installation`;
const actorPluginsPath = '/api/iori/v1/plugins';
const actorSettingsPath = (pluginId: string) => `${actorPluginsPath}/${pluginId}/actor-settings`;
const actorEnabledPath = (pluginId: string) => `${actorPluginsPath}/${pluginId}/actor-setting`;

const put = (headers: Record<string, string>, body: unknown) => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const cookie = (sessionId: string) => ({ Cookie: `sessionId=${sessionId}` });

const setup = async () => {
  const t = setupReadApi({
    pluginRegistry: PluginRegistry.build([
      actorScopedPlugin,
      instanceScopedPlugin,
      settingsPlugin,
      requiredSettingsPlugin,
    ]),
  });
  const admin = await t.signIn('read write');
  const member = await t.issueUserToken('read write');
  t.seed.addLocalActor('member', member.userId);
  const memberBearer = { Authorization: `Bearer ${member.token}` };
  return { ...t, admin, memberBearer };
};

type Setup = Awaited<ReturnType<typeof setup>>;

const storedInstanceSettings = (t: Setup, pluginId: string) =>
  t.sqlite.prepare('SELECT enabled, settings FROM plugin_installations WHERE plugin_id = ?').get(pluginId);

describe('GET と PUT /api/iori/v1/admin/plugins/:pluginId/settings', () => {
  it('認証なしを 401、管理者ではないユーザーを 403 にして、PUT は保存しない', async () => {
    const t = await setup();

    const anonymous = await t.request(instanceSettingsPath('sample-settings'));
    const getByMember = await t.request(instanceSettingsPath('sample-settings'), { headers: t.memberBearer });
    const putByMember = await t.request(
      instanceSettingsPath('sample-settings'),
      put(t.memberBearer, { values: { greeting: 'hi' } }),
    );

    expect([anonymous.status, getByMember.status, putByMember.status]).toEqual([401, 403, 403]);
    expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
  });

  it('保存前は、JSON Schema と空の値を返し、既定値だけで通る設定の問題は空にする', async () => {
    const t = await setup();

    const response = await t.request(instanceSettingsPath('sample-settings'), { headers: t.admin.bearer });
    const body = await response.json() as { schema: { type: string; properties: Record<string, unknown> } };

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ values: {}, issues: [] });
    expect(body.schema.type).toBe('object');
    expect(Object.keys(body.schema.properties)).toEqual(['greeting', 'limit']);
    expect(body.schema.properties.limit).toEqual({ default: 3, type: 'integer', minimum: 1, maximum: 10 });
  });

  it('必須の項目がある設定は、保存前は値を空のまま返し、問題に項目の位置を入れる', async () => {
    const t = await setup();

    const response = await t.request(instanceSettingsPath('sample-required'), { headers: t.admin.bearer });
    const body = await response.json() as { values: unknown; issues: Array<{ path: unknown[]; message: string }> };

    expect(body.values).toEqual({});
    expect(body.issues.map((issue) => issue.path)).toEqual([['region']]);
  });

  it('PUT は、既定値を埋めた値を保存して返し、GET にも同じ値を返す', async () => {
    const t = await setup();

    const saved = await t.request(
      instanceSettingsPath('sample-settings'),
      put(t.admin.bearer, { values: { greeting: 'hi' } }),
    );
    const fetched = await t.request(instanceSettingsPath('sample-settings'), { headers: t.admin.bearer });

    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ values: { greeting: 'hi', limit: 3 }, issues: [] });
    expect(await fetched.json()).toMatchObject({ values: { greeting: 'hi', limit: 3 }, issues: [] });
    expect(storedInstanceSettings(t, 'sample-settings')).toEqual({
      enabled: 1,
      settings: JSON.stringify({ greeting: 'hi', limit: 3 }),
    });
  });

  it('PUT は、スキーマに通らない値を 400 と問題の一覧で断り、保存しない', async () => {
    const t = await setup();

    const response = await t.request(
      instanceSettingsPath('sample-settings'),
      put(t.admin.bearer, { values: { greeting: '', limit: 11 } }),
    );
    const body = await response.json() as { issues: Array<{ path: unknown[]; message: string }> };

    expect(response.status).toBe(400);
    expect(body.issues.map((issue) => issue.path).sort()).toEqual([['greeting'], ['limit']]);
    expect(body.issues.every((issue) => issue.message.length > 0)).toBe(true);
    expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
  });

  it.each([{}, { values: 'x' }, { values: [] }, { values: null }])(
    'PUT は、values がオブジェクトではない本文 %j を 422 にして、保存しない',
    async (body) => {
      const t = await setup();

      const response = await t.request(instanceSettingsPath('sample-settings'), put(t.admin.bearer, body));

      expect(response.status).toBe(422);
      expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
    },
  );

  it.each(['missing', 'sample-instance', 'sample-actor'])(
    '未登録のプラグイン、またはインスタンス設定を宣言していないプラグイン %s を、GET も PUT も 404 にする',
    async (id) => {
      const t = await setup();

      const fetched = await t.request(instanceSettingsPath(id), { headers: t.admin.bearer });
      const saved = await t.request(instanceSettingsPath(id), put(t.admin.bearer, { values: {} }));

      expect([fetched.status, saved.status]).toEqual([404, 404]);
      expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
    },
  );

  it('設定の保存は、管理者が無効にしたプラグインを有効に戻さず、有効状態の変更は、保存済みの設定を消さない', async () => {
    const t = await setup();
    await t.request(installationPath('sample-settings'), put(t.admin.bearer, { enabled: false }));

    await t.request(instanceSettingsPath('sample-settings'), put(t.admin.bearer, { values: { greeting: 'hi' } }));
    expect(storedInstanceSettings(t, 'sample-settings')).toMatchObject({ enabled: 0 });
    await t.request(installationPath('sample-settings'), put(t.admin.bearer, { enabled: true }));

    expect(storedInstanceSettings(t, 'sample-settings')).toEqual({
      enabled: 1,
      settings: JSON.stringify({ greeting: 'hi', limit: 3 }),
    });
  });
});

describe('GET /api/iori/v1/admin/plugins の設定の項目', () => {
  const flagsOf = async (t: Setup) => {
    const response = await t.request(adminPluginsPath, { headers: t.admin.bearer });
    const body = await response.json() as {
      plugins: Array<{ id: string; hasInstanceSettings: boolean; instanceSettingsValid: boolean }>;
    };
    return Object.fromEntries(
      body.plugins.map((plugin) => [plugin.id, [plugin.hasInstanceSettings, plugin.instanceSettingsValid]]),
    );
  };

  it('設定を宣言しているかと、保存済みの設定が検証に通るかを返す', async () => {
    const t = await setup();

    expect(await flagsOf(t)).toEqual({
      'sample-actor': [false, true],
      'sample-instance': [false, true],
      'sample-settings': [true, true],
      'sample-required': [true, false],
    });

    await t.request(instanceSettingsPath('sample-required'), put(t.admin.bearer, { values: { region: 'jp' } }));
    t.sqlite.prepare('UPDATE plugin_installations SET settings = ? WHERE plugin_id = ?').run(
      '{"limit":99}',
      'sample-required',
    );
    expect((await flagsOf(t))['sample-required']).toEqual([true, false]);

    await t.request(instanceSettingsPath('sample-required'), put(t.admin.bearer, { values: { region: 'us' } }));
    expect((await flagsOf(t))['sample-required']).toEqual([true, true]);
  });
});

describe('GET と PUT /api/iori/v1/plugins/:pluginId/actor-settings', () => {
  it('認証なしを 401、read だけの scope の PUT を 403 にして、保存しない', async () => {
    const t = await setup();
    const readOnly = await t.bearerFor('read');

    const anonymous = await t.request(actorSettingsPath('sample-settings'));
    const outsideScope = await t.request(
      actorSettingsPath('sample-settings'),
      put(readOnly, { values: { nickname: 'a' } }),
    );

    expect([anonymous.status, outsideScope.status]).toEqual([401, 403]);
    expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
  });

  it('保存前は、JSON Schema と空の値を返す', async () => {
    const t = await setup();

    const response = await t.request(actorSettingsPath('sample-settings'), { headers: t.admin.bearer });
    const body = await response.json() as { schema: { properties: Record<string, unknown> } };

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ values: {}, issues: [] });
    expect(Object.keys(body.schema.properties)).toEqual(['nickname', 'notify']);
  });

  it('PUT は、既定値を埋めた値をログインしたアクターの分だけ保存し、プラグインを有効にしない', async () => {
    const t = await setup();

    const saved = await t.request(
      actorSettingsPath('sample-settings'),
      put(t.admin.bearer, { values: { nickname: 'kosui' } }),
    );
    const mine = await t.request(actorSettingsPath('sample-settings'), { headers: t.admin.bearer });
    const theirs = await t.request(actorSettingsPath('sample-settings'), { headers: t.memberBearer });

    expect(saved.status).toBe(200);
    expect(await mine.json()).toMatchObject({ values: { nickname: 'kosui', notify: false }, issues: [] });
    expect(await theirs.json()).toMatchObject({ values: {} });
    expect(t.sqlite.prepare('SELECT enabled, settings FROM plugin_actor_settings').all()).toEqual([
      { enabled: 0, settings: JSON.stringify({ nickname: 'kosui', notify: false }) },
    ]);
  });

  it('設定の保存は、有効にしたプラグインを無効にせず、有効状態の変更は、保存済みの設定を消さない', async () => {
    const t = await setup();
    await t.request(actorEnabledPath('sample-settings'), put(t.admin.bearer, { enabled: true }));

    await t.request(actorSettingsPath('sample-settings'), put(t.admin.bearer, { values: { nickname: 'a' } }));
    await t.request(actorEnabledPath('sample-settings'), put(t.admin.bearer, { enabled: false }));
    await t.request(actorEnabledPath('sample-settings'), put(t.admin.bearer, { enabled: true }));

    expect(t.sqlite.prepare('SELECT enabled, settings FROM plugin_actor_settings').all()).toEqual([
      { enabled: 1, settings: JSON.stringify({ nickname: 'a', notify: false }) },
    ]);
  });

  it('PUT は、スキーマに通らない値を 400 と問題の一覧で断り、保存しない', async () => {
    const t = await setup();

    const response = await t.request(
      actorSettingsPath('sample-settings'),
      put(t.admin.bearer, { values: { nickname: 'x'.repeat(11), notify: 'yes' } }),
    );
    const body = await response.json() as { issues: Array<{ path: unknown[] }> };

    expect(response.status).toBe(400);
    expect(body.issues.map((issue) => issue.path).sort()).toEqual([['nickname'], ['notify']]);
    expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
  });

  it.each([{}, { values: 'x' }, { values: [] }])('PUT は、不正な本文 %j を 422 にして、保存しない', async (body) => {
    const t = await setup();

    const response = await t.request(actorSettingsPath('sample-settings'), put(t.admin.bearer, body));

    expect(response.status).toBe(422);
    expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
  });

  it.each(['missing', 'sample-instance', 'sample-actor'])(
    '未登録、scope が instance、またはアクター設定を宣言していない %s を、GET も PUT も 404 にする',
    async (id) => {
      const t = await setup();

      const fetched = await t.request(actorSettingsPath(id), { headers: t.admin.bearer });
      const saved = await t.request(actorSettingsPath(id), put(t.admin.bearer, { values: {} }));

      expect([fetched.status, saved.status]).toEqual([404, 404]);
      expect(t.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
    },
  );

  it('インスタンスで無効にしたプラグインを、GET も PUT も 404 にして、保存済みの設定を残す', async () => {
    const t = await setup();
    await t.request(actorSettingsPath('sample-settings'), put(t.admin.bearer, { values: { nickname: 'a' } }));
    await t.request(installationPath('sample-settings'), put(t.admin.bearer, { enabled: false }));

    const fetched = await t.request(actorSettingsPath('sample-settings'), { headers: t.admin.bearer });
    const saved = await t.request(
      actorSettingsPath('sample-settings'),
      put(t.admin.bearer, { values: { nickname: 'b' } }),
    );

    expect([fetched.status, saved.status]).toEqual([404, 404]);
    expect(t.sqlite.prepare('SELECT settings FROM plugin_actor_settings').all()).toEqual([
      { settings: JSON.stringify({ nickname: 'a', notify: false }) },
    ]);
  });
});

describe('GET /api/iori/v1/plugins の設定の項目', () => {
  it('設定を宣言しているかと、このアクターの保存済みの設定が検証に通るかを返す', async () => {
    const t = await setup();
    const flagsOf = async () => {
      const response = await t.request(actorPluginsPath, { headers: t.admin.bearer });
      const body = await response.json() as {
        plugins: Array<{ id: string; hasActorSettings: boolean; actorSettingsValid: boolean }>;
      };
      return Object.fromEntries(
        body.plugins.map((plugin) => [plugin.id, [plugin.hasActorSettings, plugin.actorSettingsValid]]),
      );
    };

    expect(await flagsOf()).toEqual({
      'sample-actor': [false, true],
      'sample-settings': [true, true],
      'sample-required': [true, false],
    });

    await t.request(actorSettingsPath('sample-required'), put(t.admin.bearer, { values: { handle: 'kosui' } }));
    expect((await flagsOf())['sample-required']).toEqual([true, true]);
    t.sqlite.prepare('UPDATE plugin_actor_settings SET settings = ? WHERE plugin_id = ?').run(
      '{"nickname":"x"}',
      'sample-required',
    );
    expect((await flagsOf())['sample-required']).toEqual([true, false]);
  });
});

describe('ルートの ctx.settings', () => {
  const showPath = '/plugins/sample-settings/show';
  const minePath = '/plugins/sample-settings/mine';

  it('保存していないインスタンス設定には、スキーマの既定値を埋めた値を渡し、保存後はその値を渡す', async () => {
    const t = await setup();

    const before = await t.request(showPath);
    await t.request(instanceSettingsPath('sample-settings'), put(t.admin.bearer, { values: { limit: 7 } }));
    const after = await t.request(showPath);

    expect(await before.json()).toEqual({ instance: { greeting: 'hello', limit: 3 } });
    expect(await after.json()).toEqual({ instance: { greeting: 'hello', limit: 7 } });
  });

  it('アクターのルートには、そのアクターの設定を渡し、アクターが特定できないルートには渡さない', async () => {
    const t = await setup();
    await t.request(actorEnabledPath('sample-settings'), put(t.admin.bearer, { enabled: true }));
    const session = cookie(t.admin.sessionId);

    const withDefaults = await t.request(minePath, { headers: session });
    await t.request(actorSettingsPath('sample-settings'), put(t.admin.bearer, { values: { nickname: 'kosui' } }));
    const saved = await t.request(minePath, { headers: session });
    const publicRoute = await t.request(showPath, { headers: session });

    expect(await withDefaults.json()).toEqual({
      instance: { greeting: 'hello', limit: 3 },
      actor: { nickname: 'friend', notify: false },
    });
    expect(await saved.json()).toEqual({
      instance: { greeting: 'hello', limit: 3 },
      actor: { nickname: 'kosui', notify: false },
    });
    expect(await publicRoute.json()).toEqual({ instance: { greeting: 'hello', limit: 3 } });
  });

  it('認証が admin のルートには、actor のキーを渡さない', async () => {
    const t = await setup();
    const session = cookie(t.admin.sessionId);

    const adminRoute = await t.request('/plugins/sample-settings/admin-show', { headers: session });

    expect(await adminRoute.json()).toEqual({ instance: { greeting: 'hello', limit: 3 } });
  });

  it('保存済みのインスタンス設定がスキーマに通らなくなったら、無効のときと同じ 404 にして、直すと戻る', async () => {
    const t = await setup();
    await t.request(actorEnabledPath('sample-settings'), put(t.admin.bearer, { enabled: true }));
    await t.request(instanceSettingsPath('sample-settings'), put(t.admin.bearer, { values: { limit: 7 } }));
    t.sqlite.prepare('UPDATE plugin_installations SET settings = ? WHERE plugin_id = ?').run(
      '{"limit":99}',
      'sample-settings',
    );
    const session = cookie(t.admin.sessionId);

    const responses = await Promise.all([t.request(showPath), t.request(minePath, { headers: session })]);
    await t.request(instanceSettingsPath('sample-settings'), put(t.admin.bearer, { values: { limit: 5 } }));
    const repaired = await t.request(showPath);

    expect(responses.map((response) => response.status)).toEqual([404, 404]);
    expect(repaired.status).toBe(200);
  });

  it('必須の項目があるインスタンス設定は、保存するまでルートを 404 にする', async () => {
    const t = await setup();

    const before = await t.request('/plugins/sample-required/show');
    await t.request(instanceSettingsPath('sample-required'), put(t.admin.bearer, { values: { region: 'jp' } }));
    const after = await t.request('/plugins/sample-required/show');

    expect(before.status).toBe(404);
    expect(await after.json()).toEqual({ instance: { region: 'jp' } });
  });

  it('保存済みのアクター設定がスキーマに通らないアクターだけ、アクターのルートを 404 にする', async () => {
    const t = await setup();
    await t.request(instanceSettingsPath('sample-required'), put(t.admin.bearer, { values: { region: 'jp' } }));
    await t.request(actorEnabledPath('sample-required'), put(t.admin.bearer, { enabled: true }));
    const session = cookie(t.admin.sessionId);

    const before = await t.request('/plugins/sample-required/mine', { headers: session });
    await t.request(actorSettingsPath('sample-required'), put(t.admin.bearer, { values: { handle: 'kosui' } }));
    const after = await t.request('/plugins/sample-required/mine', { headers: session });
    const publicRoute = await t.request('/plugins/sample-required/show');

    expect(before.status).toBe(404);
    expect(await after.json()).toEqual({ instance: { region: 'jp' }, actor: { handle: 'kosui' } });
    expect(publicRoute.status).toBe(200);
  });
});
