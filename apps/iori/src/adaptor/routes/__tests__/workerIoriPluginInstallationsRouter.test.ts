import { definePlugin } from '@iwasa-kosui/iori-plugin-api';
import { describe, expect, it } from 'vitest';

import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { setupReadApi } from './helper/mastodonReadHarness.ts';
import { ORIGIN } from './helper/oauthHarness.ts';
import { actorScopedPlugin, instanceScopedPlugin } from './helper/samplePlugins.ts';

const listPath = '/api/iori/v1/admin/plugins';
const installationPath = (pluginId: string) => `${listPath}/${pluginId}/installation`;
const resumePath = (pluginId: string) => `${installationPath(pluginId)}/resume`;
const actorPluginsPath = '/api/iori/v1/plugins';
const actorSettingPath = (pluginId: string) => `${actorPluginsPath}/${pluginId}/actor-setting`;

const put = (headers: Record<string, string>, body: unknown) => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const cookie = (sessionId: string) => ({ Cookie: `sessionId=${sessionId}` });

const setup = async () => {
  const calls: string[] = [];
  const counted = definePlugin({
    id: 'counted',
    apiVersion: '^0.1.0',
    scope: 'instance',
    extensions: {
      routes: [
        {
          method: 'GET',
          path: '/public',
          auth: 'public',
          handle: () => {
            calls.push('public');
            return new Response('ok');
          },
        },
        {
          method: 'POST',
          path: '/write',
          auth: 'admin',
          handle: () => {
            calls.push('write');
            return new Response('ok');
          },
        },
      ],
    },
  });
  const invalid = { id: 'Bad Id', apiVersion: '^0.1.0', scope: 'instance', extensions: {} };
  const t = setupReadApi({
    pluginRegistry: PluginRegistry.build([actorScopedPlugin, instanceScopedPlugin, counted, invalid]),
  });
  const admin = await t.signIn('read write');
  const member = await t.issueUserToken('read write');
  t.seed.addLocalActor('member', member.userId);
  const memberBearer = { Authorization: `Bearer ${member.token}` };
  return { ...t, admin, member, memberBearer, calls };
};

describe('GET /api/iori/v1/admin/plugins', () => {
  it('認証なしを 401、管理者ではないユーザーを 403 にする', async () => {
    const t = await setup();

    const anonymous = await t.request(listPath);
    const notAdmin = await t.request(listPath, { headers: t.memberBearer });

    expect(anonymous.status).toBe(401);
    expect(notAdmin.status).toBe(403);
  });

  it('管理者には、登録表のすべてのプラグインを既定で有効として返し、除外したプラグインを理由つきで返す', async () => {
    const t = await setup();

    const response = await t.request(listPath, { headers: t.admin.bearer });
    const body = await response.json() as { plugins: unknown; rejected: Array<{ id: string; reasons: string[] }> };

    expect(response.status).toBe(200);
    expect(body.plugins).toEqual([
      {
        id: 'sample-actor',
        scope: 'actor',
        enabled: true,
        consecutiveFailures: 0,
        suspendedUntil: null,
        hasInstanceSettings: false,
        instanceSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
        hasEventHandlers: false,
        capabilities: [],
      },
      {
        id: 'sample-instance',
        scope: 'instance',
        enabled: true,
        consecutiveFailures: 0,
        suspendedUntil: null,
        hasInstanceSettings: false,
        instanceSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
        hasEventHandlers: false,
        capabilities: [],
      },
      {
        id: 'counted',
        scope: 'instance',
        enabled: true,
        consecutiveFailures: 0,
        suspendedUntil: null,
        hasInstanceSettings: false,
        instanceSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
        hasEventHandlers: false,
        capabilities: [],
      },
    ]);
    expect(body.rejected.map((rejection) => rejection.id)).toEqual(['Bad Id']);
    expect(body.rejected[0]?.reasons.length).toBeGreaterThan(0);
  });

  it('プラグインが宣言した capabilities を返す', async () => {
    const declared = definePlugin({
      id: 'fetcher',
      apiVersion: '^0.1.0',
      scope: 'instance',
      capabilities: ['fetch'],
      extensions: {},
    });
    const t = setupReadApi({ pluginRegistry: PluginRegistry.build([declared, instanceScopedPlugin]) });
    const admin = await t.signIn('read write');

    const response = await t.request(listPath, { headers: admin.bearer });
    const body = await response.json() as { plugins: Array<{ id: string; capabilities: string[] }> };

    expect(body.plugins.map((plugin) => [plugin.id, plugin.capabilities])).toEqual([
      ['fetcher', ['fetch']],
      ['sample-instance', []],
    ]);
  });

  it('連続の失敗の回数と、停止中なら停止の期限を ISO 文字列で返す', async () => {
    const t = await setup();
    const suspendedUntil = Date.now() + 60 * 60 * 1000;
    t.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until) VALUES (?, 1, 0, 4, ?)',
    ).run('counted', suspendedUntil);

    const response = await t.request(listPath, { headers: t.admin.bearer });
    const body = await response.json() as { plugins: Array<{ id: string }> };

    expect(body.plugins.find((plugin) => plugin.id === 'counted')).toEqual({
      id: 'counted',
      scope: 'instance',
      enabled: true,
      consecutiveFailures: 4,
      suspendedUntil: new Date(suspendedUntil).toISOString(),
      hasInstanceSettings: false,
      instanceSettingsValid: true,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      hasEventHandlers: false,
      capabilities: [],
    });
  });
});

describe('PUT /api/iori/v1/admin/plugins/:pluginId/installation', () => {
  it('管理者が無効にすると、変更後の状態を返し、GET にも反映する', async () => {
    const t = await setup();

    const changed = await t.request(installationPath('sample-instance'), put(t.admin.bearer, { enabled: false }));
    const listed = await t.request(listPath, { headers: t.admin.bearer });

    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual({ id: 'sample-instance', scope: 'instance', enabled: false });
    expect(((await listed.json()) as { plugins: Array<{ id: string; enabled: boolean }> }).plugins.map((plugin) => [
      plugin.id,
      plugin.enabled,
    ])).toEqual([['sample-actor', true], ['sample-instance', false], ['counted', true]]);
  });

  it('認証なしを 401、read だけの scope を 403、管理者ではないユーザーを 403 にする。どれも保存しない', async () => {
    const t = await setup();
    const readOnly = await t.bearerFor('read');

    const anonymous = await t.request(installationPath('sample-actor'), put({}, { enabled: false }));
    const outsideScope = await t.request(installationPath('sample-actor'), put(readOnly, { enabled: false }));
    const notAdmin = await t.request(installationPath('sample-actor'), put(t.memberBearer, { enabled: false }));

    expect(anonymous.status).toBe(401);
    expect(outsideScope.status).toBe(403);
    expect(notAdmin.status).toBe(403);
    expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
  });

  it.each(['missing', 'Bad Id'])('登録表に無い、または除外された %s を 404 にして、保存しない', async (id) => {
    const t = await setup();

    const response = await t.request(installationPath(id), put(t.admin.bearer, { enabled: false }));

    expect(response.status).toBe(404);
    expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
  });

  it.each([{}, { enabled: 'false' }, { enabled: 0 }])('不正な本文 %j を 422 にして、保存しない', async (body) => {
    const t = await setup();

    const response = await t.request(installationPath('sample-actor'), put(t.admin.bearer, body));

    expect(response.status).toBe(422);
    expect(t.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
  });
});

describe('POST /api/iori/v1/admin/plugins/:pluginId/installation/resume', () => {
  const post = (headers: Record<string, string>) => ({ method: 'POST', headers });
  const suspend = (t: Awaited<ReturnType<typeof setup>>, pluginId: string, suspendedUntil: number) =>
    t.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until) VALUES (?, 1, 0, 0, ?)',
    ).run(pluginId, suspendedUntil);

  it('管理者が停止中のプラグインを解除すると 200 を返し、GET の停止の期限が消え、解除のイベントを残す', async () => {
    const t = await setup();
    suspend(t, 'counted', Date.now() + 60 * 60 * 1000);

    const response = await t.request(resumePath('counted'), post(t.admin.bearer));
    const listed = await t.request(listPath, { headers: t.admin.bearer });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: 'counted', scope: 'instance', enabled: true });
    expect(
      ((await listed.json()) as { plugins: Array<{ id: string; suspendedUntil: string | null }> }).plugins.find((
        plugin,
      ) => plugin.id === 'counted')?.suspendedUntil,
    ).toBeNull();
    expect(t.sqlite.prepare('SELECT eventName FROM domain_events WHERE aggregateName = ?').all('pluginInstallation'))
      .toEqual([{ eventName: 'pluginInstallation.resumed' }]);
  });

  it('認証なしを 401、read だけの scope を 403、管理者ではないユーザーを 403 にする。どれも停止を保つ', async () => {
    const t = await setup();
    const suspendedUntil = Date.now() + 60 * 60 * 1000;
    suspend(t, 'counted', suspendedUntil);
    const readOnly = await t.bearerFor('read');

    const anonymous = await t.request(resumePath('counted'), post({}));
    const outsideScope = await t.request(resumePath('counted'), post(readOnly));
    const notAdmin = await t.request(resumePath('counted'), post(t.memberBearer));

    expect(anonymous.status).toBe(401);
    expect(outsideScope.status).toBe(403);
    expect(notAdmin.status).toBe(403);
    expect(t.sqlite.prepare('SELECT suspended_until FROM plugin_installations').all()).toEqual([
      { suspended_until: suspendedUntil },
    ]);
  });

  it.each(['missing', 'Bad Id'])('登録表に無い、または除外された %s を 404 にする', async (id) => {
    const t = await setup();

    const response = await t.request(resumePath(id), post(t.admin.bearer));

    expect(response.status).toBe(404);
  });

  it('行が無いプラグイン、停止していないプラグイン、期限が過ぎたプラグインを 409 にして、イベントを残さない', async () => {
    const t = await setup();
    suspend(t, 'counted', Date.now() - 1_000);

    const noRow = await t.request(resumePath('sample-actor'), post(t.admin.bearer));
    const expired = await t.request(resumePath('counted'), post(t.admin.bearer));

    expect(noRow.status).toBe(409);
    expect(expired.status).toBe(409);
    expect(t.sqlite.prepare('SELECT * FROM domain_events WHERE aggregateName = ?').all('pluginInstallation')).toEqual(
      [],
    );
  });

  it('解除の更新の直前に別の停止が記録されたときは 409 にして、新しい停止を保ち、イベントを残さない', async () => {
    const t = await setup();
    suspend(t, 'counted', Date.now() + 60 * 60 * 1000);
    t.sqlite.exec(`
      CREATE TRIGGER suspend_again BEFORE UPDATE ON plugin_installations
      BEGIN
        UPDATE plugin_installations SET suspended_until = 9000000000000, consecutive_failures = 1
          WHERE plugin_id = OLD.plugin_id;
        SELECT RAISE(IGNORE);
      END
    `);

    const response = await t.request(resumePath('counted'), post(t.admin.bearer));

    expect(response.status).toBe(409);
    expect(t.sqlite.prepare('SELECT consecutive_failures, suspended_until FROM plugin_installations').all()).toEqual([
      { consecutive_failures: 1, suspended_until: 9_000_000_000_000 },
    ]);
    expect(t.sqlite.prepare('SELECT * FROM domain_events WHERE aggregateName = ?').all('pluginInstallation')).toEqual(
      [],
    );
  });

  it('別オリジンからのセッション付き POST を 403 にして、停止を保つ', async () => {
    const t = await setup();
    const suspendedUntil = Date.now() + 60 * 60 * 1000;
    suspend(t, 'counted', suspendedUntil);

    const response = await t.request(resumePath('counted'), {
      method: 'POST',
      headers: { Origin: 'https://other.example', ...cookie(t.admin.sessionId) },
    });

    expect(response.status).toBe(403);
    expect(t.sqlite.prepare('SELECT suspended_until FROM plugin_installations').all()).toEqual([
      { suspended_until: suspendedUntil },
    ]);
    expect(t.sqlite.prepare('SELECT * FROM domain_events WHERE aggregateName = ?').all('pluginInstallation')).toEqual(
      [],
    );
  });
});

describe('インスタンスで無効にしたプラグイン', () => {
  it('/plugins/<id>/* の public・actor・admin のすべてのルートを 404 にして、handle を呼ばない', async () => {
    const t = await setup();
    await t.request(actorSettingPath('sample-actor'), put(t.admin.bearer, { enabled: true }));
    await t.request(installationPath('sample-actor'), put(t.admin.bearer, { enabled: false }));
    await t.request(installationPath('counted'), put(t.admin.bearer, { enabled: false }));
    const session = cookie(t.admin.sessionId);

    const responses = await Promise.all([
      t.request('/plugins/sample-actor/public'),
      t.request('/plugins/sample-actor/echo', { method: 'POST', headers: { Origin: ORIGIN, ...session }, body: 'x' }),
      t.request('/plugins/sample-actor/admin', { headers: session }),
      t.request('/plugins/sample-actor/echo', { method: 'POST', headers: { Origin: ORIGIN }, body: 'x' }),
      t.request('/plugins/counted/public'),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404, 404, 404]);
    expect(t.calls).toEqual([]);
    expect((await t.request('/plugins/sample-instance/info')).status).toBe(200);
  });

  it('不正な Bearer トークンと別オリジンからのセッション付き書き込みも、認証より前に 404 にして、handle を呼ばない', async () => {
    const t = await setup();
    await t.request(installationPath('counted'), put(t.admin.bearer, { enabled: false }));
    const invalidBearer = { Authorization: 'Bearer invalid-token' };
    const crossOrigin = { Origin: 'https://other.example', ...cookie(t.admin.sessionId) };

    const responses = await Promise.all([
      t.request('/plugins/counted/write', { method: 'POST', headers: invalidBearer, body: 'x' }),
      t.request('/plugins/counted/write', { method: 'POST', headers: crossOrigin, body: 'x' }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404]);
    expect(t.calls).toEqual([]);
  });

  it('有効なときは、不正な Bearer トークンを 401、別オリジンからのセッション付き書き込みを 403 にして、handle を呼ばない', async () => {
    const t = await setup();

    const invalidBearer = await t.request('/plugins/counted/write', {
      method: 'POST',
      headers: { Authorization: 'Bearer invalid-token' },
      body: 'x',
    });
    const crossOrigin = await t.request('/plugins/counted/write', {
      method: 'POST',
      headers: { Origin: 'https://other.example', ...cookie(t.admin.sessionId) },
      body: 'x',
    });

    expect(invalidBearer.status).toBe(401);
    expect(crossOrigin.status).toBe(403);
    expect(t.calls).toEqual([]);
  });

  it('アクター向けの一覧に出さず、アクターの設定の変更を 404 にして、保存済みの選択は消さない', async () => {
    const t = await setup();
    await t.request(actorSettingPath('sample-actor'), put(t.admin.bearer, { enabled: true }));

    await t.request(installationPath('sample-actor'), put(t.admin.bearer, { enabled: false }));
    const listed = await t.request(actorPluginsPath, { headers: t.admin.bearer });
    const changed = await t.request(actorSettingPath('sample-actor'), put(t.admin.bearer, { enabled: false }));

    expect(await listed.json()).toEqual({ plugins: [] });
    expect(changed.status).toBe(404);
    expect(t.sqlite.prepare('SELECT plugin_id, enabled FROM plugin_actor_settings').all()).toEqual([
      { plugin_id: 'sample-actor', enabled: 1 },
    ]);
  });

  it('再び有効にすると、ルートが動き、アクターの選択が戻る', async () => {
    const t = await setup();
    await t.request(actorSettingPath('sample-actor'), put(t.admin.bearer, { enabled: true }));
    await t.request(installationPath('sample-actor'), put(t.admin.bearer, { enabled: false }));
    await t.request(installationPath('counted'), put(t.admin.bearer, { enabled: false }));

    await t.request(installationPath('sample-actor'), put(t.admin.bearer, { enabled: true }));
    await t.request(installationPath('counted'), put(t.admin.bearer, { enabled: true }));

    const listed = await t.request(actorPluginsPath, { headers: t.admin.bearer });
    const echo = await t.request('/plugins/sample-actor/echo', {
      method: 'POST',
      headers: { Origin: ORIGIN, ...cookie(t.admin.sessionId) },
      body: 'x',
    });
    const counted = await t.request('/plugins/counted/public');
    expect(await listed.json()).toEqual({
      plugins: [{
        id: 'sample-actor',
        enabled: true,
        hasActorSettings: false,
        actorSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
        capabilities: [],
      }],
    });
    expect(echo.status).toBe(200);
    expect(counted.status).toBe(200);
    expect(t.calls).toEqual(['public']);
  });
});
