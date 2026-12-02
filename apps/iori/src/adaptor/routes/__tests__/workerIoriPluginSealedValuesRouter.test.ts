import { describe, expect, it, vi } from 'vitest';

import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { setupReadApi } from './helper/mastodonReadHarness.ts';
import {
  actorScopedPlugin,
  instanceScopedPlugin,
  instanceSecretsPlugin,
  secretsPlugin,
  settingsPlugin,
} from './helper/samplePlugins.ts';

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

const adminPluginsPath = '/api/iori/v1/admin/plugins';
const actorPluginsPath = '/api/iori/v1/plugins';
const actorSecretsPath = (pluginId: string, name?: string) =>
  `${actorPluginsPath}/${pluginId}/actor-secrets${name === undefined ? '' : `/${name}`}`;
const instanceSecretsPath = (pluginId: string) => `${adminPluginsPath}/${pluginId}/secrets`;
const actorEnabledPath = (pluginId: string) => `${actorPluginsPath}/${pluginId}/actor-setting`;

const send = (method: 'PUT' | 'DELETE', headers: Record<string, string>, body?: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json', ...headers },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const cookie = (sessionId: string) => ({ Cookie: `sessionId=${sessionId}` });

const setup = async (env: Record<string, unknown> = { BLUESKY_CREDENTIAL_KEY: KEY }) => {
  const t = setupReadApi({
    pluginRegistry: PluginRegistry.build([
      actorScopedPlugin,
      instanceScopedPlugin,
      settingsPlugin,
      secretsPlugin,
      instanceSecretsPlugin,
    ]),
    pluginEnv: env,
  });
  const admin = await t.signIn('read write');
  const member = await t.issueUserToken('read write');
  t.seed.addLocalActor('member', member.userId);
  const memberBearer = { Authorization: `Bearer ${member.token}` };
  return { ...t, admin, member, memberBearer };
};

type Setup = Awaited<ReturnType<typeof setup>>;

const secretsOf = async (response: Response) =>
  (await response.json() as { secrets: Array<{ name: string; isSet: boolean }> }).secrets;

const storedColumns = (t: Setup) =>
  t.sqlite.prepare('SELECT plugin_id, enabled, settings, secrets FROM plugin_actor_settings ORDER BY plugin_id')
    .all() as Array<{ plugin_id: string; enabled: number; settings: string; secrets: string }>;

describe('/api/iori/v1/plugins/:pluginId/actor-secrets', () => {
  it('認証なしを 401 にし、保存しない', async () => {
    const t = await setup();

    const responses = await Promise.all([
      t.request(actorSecretsPath('sample-secrets')),
      t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('PUT', {}, { value: 'v' })),
      t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('DELETE', {})),
    ]);

    expect(responses.map((response) => response.status)).toEqual([401, 401, 401]);
    expect(storedColumns(t)).toEqual([]);
  });

  it('保存前は、宣言した順に、すべて未設定として返す', async () => {
    const t = await setup();

    const response = await t.request(actorSecretsPath('sample-secrets'), { headers: t.admin.bearer });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      secrets: [{ name: 'USER_TOKEN', isSet: false }, { name: 'SECOND_TOKEN', isSet: false }],
    });
  });

  it('PUT は暗号化して保存し、値を返さず、GET と DELETE の後の isSet に反映する', async () => {
    const t = await setup();

    const saved = await t.request(
      actorSecretsPath('sample-secrets', 'SECOND_TOKEN'),
      send('PUT', t.admin.bearer, { value: 'plain-value-1234' }),
    );
    const fetched = await t.request(actorSecretsPath('sample-secrets'), { headers: t.admin.bearer });
    const deleted = await t.request(
      actorSecretsPath('sample-secrets', 'SECOND_TOKEN'),
      send('DELETE', t.admin.bearer),
    );
    const afterDelete = await t.request(actorSecretsPath('sample-secrets'), { headers: t.admin.bearer });

    const expected = [{ name: 'USER_TOKEN', isSet: false }, { name: 'SECOND_TOKEN', isSet: true }];
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ secrets: expected });
    expect(await fetched.json()).toEqual({ secrets: expected });
    expect(deleted.status).toBe(200);
    expect(await secretsOf(deleted)).toEqual([
      { name: 'USER_TOKEN', isSet: false },
      { name: 'SECOND_TOKEN', isSet: false },
    ]);
    expect(await secretsOf(afterDelete)).toEqual([
      { name: 'USER_TOKEN', isSet: false },
      { name: 'SECOND_TOKEN', isSet: false },
    ]);
  });

  it('保存した値は平文で DB に残らず、有効状態と設定を上書きしない', async () => {
    const t = await setup();
    await t.request(actorEnabledPath('sample-secrets'), send('PUT', t.admin.bearer, { enabled: true }));

    await t.request(
      actorSecretsPath('sample-secrets', 'USER_TOKEN'),
      send('PUT', t.admin.bearer, { value: 'plain-value-1234' }),
    );

    const [row] = storedColumns(t);
    expect(row).toMatchObject({ plugin_id: 'sample-secrets', enabled: 1, settings: '{}' });
    expect(row!.secrets).not.toContain('plain-value-1234');
    expect(Object.keys(JSON.parse(row!.secrets))).toEqual(['USER_TOKEN']);
    expect(JSON.stringify(t.sqlite.prepare('SELECT * FROM domain_events').all())).not.toContain('plain-value-1234');
  });

  it('値が空、上限の 4096 文字を超える、文字列ではない本文を 422 にして、保存しない', async () => {
    const t = await setup();

    const bodies = [{ value: '' }, { value: 'x'.repeat(4097) }, { value: 1 }, {}];
    const responses = await Promise.all(
      bodies.map((body) =>
        t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('PUT', t.admin.bearer, body))
      ),
    );
    const atLimit = await t.request(
      actorSecretsPath('sample-secrets', 'USER_TOKEN'),
      send('PUT', t.admin.bearer, { value: 'x'.repeat(4096) }),
    );

    expect(responses.map((response) => response.status)).toEqual([422, 422, 422, 422]);
    expect(atLimit.status).toBe(200);
  });

  it('アクターごとに別の値として保存し、本人以外の GET に値の有無を見せない', async () => {
    const t = await setup();

    await t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('PUT', t.admin.bearer, { value: 'a' }));
    const memberView = await t.request(actorSecretsPath('sample-secrets'), { headers: t.memberBearer });

    expect(await secretsOf(memberView)).toEqual([
      { name: 'USER_TOKEN', isSet: false },
      { name: 'SECOND_TOKEN', isSet: false },
    ]);
  });

  it('read だけのトークンでは、PUT と DELETE を拒む', async () => {
    const t = await setup();
    const readOnly = await t.issueUserToken('read');
    t.seed.addLocalActor('reader', readOnly.userId);
    const bearer = { Authorization: `Bearer ${readOnly.token}` };

    const getResponse = await t.request(actorSecretsPath('sample-secrets'), { headers: bearer });
    const putResponse = await t.request(
      actorSecretsPath('sample-secrets', 'USER_TOKEN'),
      send('PUT', bearer, { value: 'v' }),
    );
    const deleteResponse = await t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('DELETE', bearer));

    expect(getResponse.status).toBe(200);
    expect([putResponse.status, deleteResponse.status]).toEqual([403, 403]);
    expect(storedColumns(t)).toEqual([]);
  });

  it.each([
    ['未登録のプラグイン', 'missing', 'USER_TOKEN'],
    ['アクターの秘密値を宣言していないプラグイン', 'sample-settings', 'USER_TOKEN'],
    ['scope が instance のプラグイン', 'sample-instance-secrets', 'ONLY_KEY'],
    ['宣言していない名前', 'sample-secrets', 'NOT_DECLARED'],
    ['インスタンスの秘密値の名前', 'sample-secrets', 'API_KEY'],
  ])('%s を、GET 以外は 404 にして、保存しない', async (_label, pluginId, name) => {
    const t = await setup();

    const saved = await t.request(actorSecretsPath(pluginId, name), send('PUT', t.admin.bearer, { value: 'v' }));
    const deleted = await t.request(actorSecretsPath(pluginId, name), send('DELETE', t.admin.bearer));

    expect([saved.status, deleted.status]).toEqual([404, 404]);
    expect(storedColumns(t)).toEqual([]);
  });

  it.each(['missing', 'sample-settings', 'sample-instance-secrets'])(
    'アクターの秘密値を宣言していないプラグイン %s の GET を 404 にする',
    async (pluginId) => {
      const t = await setup();

      const response = await t.request(actorSecretsPath(pluginId), { headers: t.admin.bearer });

      expect(response.status).toBe(404);
    },
  );

  it('管理者が無効にしたプラグインを、404 にする', async () => {
    const t = await setup();
    await t.request(`${adminPluginsPath}/sample-secrets/installation`, send('PUT', t.admin.bearer, { enabled: false }));

    const response = await t.request(actorSecretsPath('sample-secrets'), { headers: t.admin.bearer });

    expect(response.status).toBe(404);
  });

  it.each([
    ['鍵が未設定', {}],
    ['鍵が不正', { BLUESKY_CREDENTIAL_KEY: 'not-a-key' }],
  ])('%s のときは、GET も PUT も DELETE も 503 にして、保存しない', async (_label, env) => {
    const t = await setup(env);

    const responses = await Promise.all([
      t.request(actorSecretsPath('sample-secrets'), { headers: t.admin.bearer }),
      t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('PUT', t.admin.bearer, { value: 'v' })),
      t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('DELETE', t.admin.bearer)),
    ]);

    expect(responses.map((response) => response.status)).toEqual([503, 503, 503]);
    expect(await responses[0]!.json()).toEqual({ error: 'Plugin secrets are not available' });
    expect(storedColumns(t)).toEqual([]);
  });

  it('鍵が不正なときの警告は、アクターの秘密値の API を呼んだときだけ出し、一覧や設定の API では出さない', async () => {
    const t = await setup({ BLUESKY_CREDENTIAL_KEY: 'not-a-key' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const keyInvalid = JSON.stringify({ event: 'plugin_secret_key_invalid' });

    await t.request(actorPluginsPath, { headers: t.admin.bearer });
    await t.request(actorEnabledPath('sample-secrets'), send('PUT', t.admin.bearer, { enabled: true }));
    await t.request(`${adminPluginsPath}/sample-secrets/secrets`, { headers: t.admin.bearer });
    expect(warn).not.toHaveBeenCalledWith(keyInvalid);

    await t.request(actorSecretsPath('sample-secrets'), { headers: t.admin.bearer });
    expect(warn).toHaveBeenCalledExactlyOnceWith(keyInvalid);
    warn.mockRestore();
  });

  it('保存していない名前の DELETE は、イベントを残さず、そのままの一覧を返す', async () => {
    const t = await setup();

    const response = await t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('DELETE', t.admin.bearer));

    expect(response.status).toBe(200);
    expect(
      t.sqlite.prepare('SELECT count(*) n FROM domain_events WHERE eventName LIKE ?').get('pluginActorSetting.secret%'),
    )
      .toEqual({ n: 0 });
  });
});

describe('GET /api/iori/v1/admin/plugins/:pluginId/secrets', () => {
  const env = {
    BLUESKY_CREDENTIAL_KEY: KEY,
    PLUGIN_SAMPLE_SECRETS__API_KEY: 'instance-value',
    PLUGIN_SAMPLE_SECRETS__SPARE_KEY: '',
  };

  it('認証なしを 401、管理者ではないユーザーを 403 にする', async () => {
    const t = await setup(env);

    const anonymous = await t.request(instanceSecretsPath('sample-secrets'));
    const member = await t.request(instanceSecretsPath('sample-secrets'), { headers: t.memberBearer });

    expect([anonymous.status, member.status]).toEqual([401, 403]);
  });

  it('宣言した順に、Workers の secret の名前と設定の有無を返し、空文字は未設定とし、値を返さない', async () => {
    const t = await setup(env);

    const response = await t.request(instanceSecretsPath('sample-secrets'), { headers: t.admin.bearer });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      secrets: [
        { name: 'API_KEY', envName: 'PLUGIN_SAMPLE_SECRETS__API_KEY', isSet: true },
        { name: 'SPARE_KEY', envName: 'PLUGIN_SAMPLE_SECRETS__SPARE_KEY', isSet: false },
      ],
    });
  });

  it('インスタンスの秘密値を宣言していないプラグインは空の一覧、未登録のプラグインは 404 にする', async () => {
    const t = await setup(env);

    const none = await t.request(instanceSecretsPath('sample-settings'), { headers: t.admin.bearer });
    const missing = await t.request(instanceSecretsPath('missing'), { headers: t.admin.bearer });

    expect(await none.json()).toEqual({ secrets: [] });
    expect(missing.status).toBe(404);
  });
});

describe('一覧の hasInstanceSecrets と hasActorSecrets', () => {
  it('管理者の一覧とアクターの一覧に、宣言の有無を返す', async () => {
    const t = await setup();
    type Item = { id: string; hasInstanceSecrets: boolean; hasActorSecrets: boolean };
    const flagsOf = (items: Item[]) =>
      Object.fromEntries(items.map((item) => [item.id, [item.hasInstanceSecrets, item.hasActorSecrets]]));

    const admin = await (await t.request(adminPluginsPath, { headers: t.admin.bearer })).json() as { plugins: Item[] };
    const actor = await (await t.request(actorPluginsPath, { headers: t.admin.bearer })).json() as { plugins: Item[] };

    expect(flagsOf(admin.plugins)).toMatchObject({
      'sample-secrets': [true, true],
      'sample-instance-secrets': [true, false],
      'sample-settings': [false, false],
    });
    expect(flagsOf(actor.plugins)).toEqual({
      'sample-actor': [false, false],
      'sample-settings': [false, false],
      'sample-secrets': [true, true],
    });
  });
});

describe('ルートの ctx.secrets', () => {
  const env = { BLUESKY_CREDENTIAL_KEY: KEY, PLUGIN_SAMPLE_SECRETS__API_KEY: 'instance-value' };
  const readPath = '/plugins/sample-secrets/read';
  const minePath = '/plugins/sample-secrets/mine';

  const prepare = async (environment: Record<string, unknown> = env) => {
    const t = await setup(environment);
    await t.request(actorEnabledPath('sample-secrets'), send('PUT', t.admin.bearer, { enabled: true }));
    await t.request(
      actorSecretsPath('sample-secrets', 'USER_TOKEN'),
      send('PUT', t.admin.bearer, { value: 'actor-value' }),
    );
    return { ...t, session: cookie(t.admin.sessionId) };
  };

  it('インスタンスの秘密値はどのルートでも読め、アクターの秘密値はアクターを特定できないルートでは読めない', async () => {
    const t = await prepare();

    const publicRoute = await t.request(readPath, { headers: t.session });
    const adminRoute = await t.request('/plugins/sample-secrets/admin-read', { headers: t.session });

    const expected = { instance: 'instance-value', unsetInstance: null, actor: null, undeclared: null };
    expect(await publicRoute.json()).toEqual(expected);
    expect(await adminRoute.json()).toEqual(expected);
  });

  it('認証が actor のルートでは、そのアクターのアクターの秘密値を復号して読め、宣言していない名前は undefined にする', async () => {
    const t = await prepare();

    const mine = await t.request(minePath, { headers: t.session });

    expect(await mine.json()).toEqual({
      instance: 'instance-value',
      unsetInstance: null,
      actor: 'actor-value',
      undeclared: null,
    });
  });

  it('ほかのアクターが保存した値は読めず、削除した値は読めなくなる', async () => {
    const t = await prepare();
    await t.request(actorEnabledPath('sample-secrets'), send('PUT', t.memberBearer, { enabled: true }));

    const member = await t.request(minePath, { headers: cookie(t.member.sessionId) });
    await t.request(actorSecretsPath('sample-secrets', 'USER_TOKEN'), send('DELETE', t.admin.bearer));
    const afterDelete = await t.request(minePath, { headers: t.session });

    expect(member.status).toBe(200);
    expect(await member.json()).toMatchObject({ instance: 'instance-value', actor: null });
    expect(await afterDelete.json()).toMatchObject({ actor: null });
  });

  it('復号できない値は undefined にして、ルートを失敗させず、ログに値を出さない', async () => {
    const t = await prepare();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    t.sqlite.prepare('UPDATE plugin_actor_settings SET secrets = ?').run(
      JSON.stringify({ USER_TOKEN: { ciphertext: 'AAAA', iv: 'AAAA', keyVersion: 1 } }),
    );

    const mine = await t.request(minePath, { headers: t.session });

    expect(mine.status).toBe(200);
    expect(await mine.json()).toMatchObject({ instance: 'instance-value', actor: null });
    expect(warn).toHaveBeenCalledWith(
      JSON.stringify({ event: 'plugin_actor_secret_decrypt_failed', pluginId: 'sample-secrets', name: 'USER_TOKEN' }),
    );
    warn.mockRestore();
  });

  it('鍵が不正なときの警告は、アクターの秘密値を読むルートだけが 1 回出し、読まないルートでは出さない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const keyInvalid = JSON.stringify({ event: 'plugin_secret_key_invalid' });
    const t = await setup({ BLUESKY_CREDENTIAL_KEY: 'not-a-key', PLUGIN_SAMPLE_SECRETS__API_KEY: 'instance-value' });
    await t.request(actorEnabledPath('sample-secrets'), send('PUT', t.admin.bearer, { enabled: true }));
    t.sqlite.prepare('UPDATE plugin_actor_settings SET secrets = ?').run(
      JSON.stringify({ USER_TOKEN: { ciphertext: 'AAAA', iv: 'AAAA', keyVersion: 1 } }),
    );

    await t.request(readPath, { headers: cookie(t.admin.sessionId) });
    expect(warn).not.toHaveBeenCalledWith(keyInvalid);

    const mine = await t.request(minePath, { headers: cookie(t.admin.sessionId) });
    expect(await mine.json()).toMatchObject({ instance: 'instance-value', actor: null });
    expect(warn).toHaveBeenCalledExactlyOnceWith(keyInvalid);
    warn.mockRestore();
  });

  it('鍵が未設定のときは、保存済みの値があっても、アクターの秘密値だけ undefined にして、ルートは動く', async () => {
    const t = await prepare({ PLUGIN_SAMPLE_SECRETS__API_KEY: 'instance-value' });
    t.sqlite.prepare('UPDATE plugin_actor_settings SET secrets = ?').run(
      JSON.stringify({ USER_TOKEN: { ciphertext: 'AAAA', iv: 'AAAA', keyVersion: 1 } }),
    );

    const mine = await t.request(minePath, { headers: t.session });

    expect(await mine.json()).toMatchObject({ instance: 'instance-value', actor: null });
  });

  it('空文字の環境変数は、未設定として undefined にする', async () => {
    const t = await prepare({ BLUESKY_CREDENTIAL_KEY: KEY, PLUGIN_SAMPLE_SECRETS__API_KEY: '' });

    const response = await t.request(readPath);

    expect(await response.json()).toMatchObject({ instance: null });
  });
});
