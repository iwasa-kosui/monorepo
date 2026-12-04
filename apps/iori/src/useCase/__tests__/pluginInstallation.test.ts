import { afterEach, describe, expect, it } from 'vitest';

import { createMastodonSeed } from '../../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1ActorResolverByUserId } from '../../adaptor/d1/actor/actorResolverByUserId.ts';
import { createD1PluginActorSettingChangedStore } from '../../adaptor/d1/pluginActorSetting/pluginActorSettingChangedStore.ts';
import {
  createD1PluginActorSettingResolver,
  createD1PluginActorSettingsResolverByActorId,
} from '../../adaptor/d1/pluginActorSetting/pluginActorSettingResolver.ts';
import { createD1PluginActorSettingValuesResolverByActorId } from '../../adaptor/d1/pluginActorSetting/pluginActorSettingValuesResolver.ts';
import { createD1PluginInstallationChangedStore } from '../../adaptor/d1/pluginInstallation/pluginInstallationChangedStore.ts';
import {
  createD1PluginInstallationHealthResolver,
  createD1PluginInstallationHealthsResolver,
} from '../../adaptor/d1/pluginInstallation/pluginInstallationHealthResolver.ts';
import {
  createD1PluginInstallationResolver,
  createD1PluginInstallationsResolver,
} from '../../adaptor/d1/pluginInstallation/pluginInstallationResolver.ts';
import { createD1PluginInstallationResumedStore } from '../../adaptor/d1/pluginInstallation/pluginInstallationResumedStore.ts';
import { createD1PluginInstallationSettingsValuesListResolver } from '../../adaptor/d1/pluginInstallation/pluginInstallationSettingsValuesResolver.ts';
import { createD1UserResolver } from '../../adaptor/d1/user/userResolver.ts';
import { actorScopedPlugin, instanceScopedPlugin } from '../../adaptor/routes/__tests__/helper/samplePlugins.ts';
import { Instant } from '../../domain/instant/instant.ts';
import type { PluginInstallationResumedStore } from '../../domain/pluginInstallation/pluginInstallation.ts';
import { UserId } from '../../domain/user/userId.ts';
import { PluginRegistry } from '../../plugin/pluginRegistry.ts';
import { ChangePluginActorSettingUseCase } from '../changePluginActorSetting.ts';
import { ChangePluginInstallationUseCase } from '../changePluginInstallation.ts';
import { IsInstanceAdmin } from '../isInstanceAdmin.ts';
import { ListActorPluginsUseCase } from '../listActorPlugins.ts';
import { ListPluginInstallationsUseCase } from '../listPluginInstallations.ts';
import { ResumePluginInstallationUseCase } from '../resumePluginInstallation.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = (
  wrapResumedStore: (
    store: PluginInstallationResumedStore,
    fixture: ReturnType<typeof createSqliteD1Fixture>,
  ) => PluginInstallationResumedStore = (store) => store,
) => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const { db } = fixture;
  const seed = createMastodonSeed(fixture);
  const admin = seed.addLocalActor('admin', undefined, 'admin');
  const member = seed.addLocalActor('member');
  const rejected = { id: 'Bad Id', apiVersion: '^0.1.0', scope: 'instance', extensions: {} };
  const pluginRegistry = PluginRegistry.build([actorScopedPlugin, instanceScopedPlugin, rejected]);
  const actorResolverByUserId = createD1ActorResolverByUserId(db);
  const pluginInstallationResolver = createD1PluginInstallationResolver(db);
  const pluginInstallationsResolver = createD1PluginInstallationsResolver(db);
  const isInstanceAdmin = IsInstanceAdmin.create({ userResolver: createD1UserResolver(db) });
  const pluginActorSettingResolver = createD1PluginActorSettingResolver(db);
  let clock = 1_000;
  const now = () => Instant.orThrow(clock++);
  return {
    fixture,
    admin: UserId.orThrow(admin.userId),
    member: UserId.orThrow(member.userId),
    list: ListPluginInstallationsUseCase.create({
      isInstanceAdmin,
      pluginRegistry,
      pluginInstallationsResolver,
      pluginInstallationHealthsResolver: createD1PluginInstallationHealthsResolver(db),
      pluginInstallationSettingsValuesListResolver: createD1PluginInstallationSettingsValuesListResolver(db),
      now: () => Instant.orThrow(1_000_000),
    }),
    change: ChangePluginInstallationUseCase.create({
      isInstanceAdmin,
      pluginRegistry,
      pluginInstallationResolver,
      pluginInstallationChangedStore: createD1PluginInstallationChangedStore(db),
      now,
    }),
    resume: ResumePluginInstallationUseCase.create({
      isInstanceAdmin,
      pluginRegistry,
      pluginInstallationResolver,
      pluginInstallationHealthResolver: createD1PluginInstallationHealthResolver(db),
      pluginInstallationResumedStore: wrapResumedStore(createD1PluginInstallationResumedStore(db), fixture),
      now,
    }),
    listActorPlugins: ListActorPluginsUseCase.create({
      pluginRegistry,
      actorResolverByUserId,
      pluginActorSettingsResolverByActorId: createD1PluginActorSettingsResolverByActorId(db),
      pluginInstallationsResolver,
      pluginActorSettingValuesResolverByActorId: createD1PluginActorSettingValuesResolverByActorId(db),
    }),
    changeActorSetting: ChangePluginActorSettingUseCase.create({
      pluginRegistry,
      actorResolverByUserId,
      pluginActorSettingResolver,
      pluginInstallationResolver,
      pluginActorSettingChangedStore: createD1PluginActorSettingChangedStore(db),
      now,
    }),
    eventNames: () =>
      (fixture.sqlite.prepare('SELECT eventName FROM domain_events WHERE aggregateName = ? ORDER BY rowid')
        .all('pluginInstallation') as Array<{ eventName: string }>).map((row) => row.eventName),
  };
};

describe('ListPluginInstallations と ChangePluginInstallation', () => {
  it('行が無いプラグインを有効として、登録表が除外したプラグインを理由つきで一覧する', async () => {
    const { admin, list } = setup();

    const listed = await list.run({ actorUserId: admin });

    expect(listed.ok).toBe(true);
    expect(listed.val).toMatchObject({
      plugins: [
        { id: 'sample-actor', scope: 'actor', enabled: true },
        { id: 'sample-instance', scope: 'instance', enabled: true },
      ],
      rejections: [{ pluginId: 'Bad Id' }],
    });
  });

  it('無効にしたプラグインを、一覧でも無効にして、ほかのプラグインは有効のままにする', async () => {
    const { admin, list, change } = setup();

    const changed = await change.run({ actorUserId: admin, pluginId: 'sample-instance', enabled: false });

    expect(changed).toEqual({ ok: true, val: { id: 'sample-instance', scope: 'instance', enabled: false } });
    expect((await list.run({ actorUserId: admin })).val?.plugins).toEqual([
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
        enabled: false,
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
  });

  it('連続の失敗の回数を一覧に出し、停止の期限は、まだ先のときだけ ISO 文字列で出す', async () => {
    const { fixture, admin, list } = setup();
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until) VALUES (?, 1, 0, ?, ?)',
    ).run('sample-actor', 3, 2_000_000);
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until) VALUES (?, 1, 0, ?, ?)',
    ).run('sample-instance', 0, 500_000);

    expect((await list.run({ actorUserId: admin })).val?.plugins).toEqual([
      {
        id: 'sample-actor',
        scope: 'actor',
        enabled: true,
        consecutiveFailures: 3,
        suspendedUntil: new Date(2_000_000).toISOString(),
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
    ]);
  });

  it('状態が変わらない操作は、行もイベントも残さない（冪等）', async () => {
    const { fixture, admin, change, eventNames } = setup();

    await change.run({ actorUserId: admin, pluginId: 'sample-actor', enabled: true });
    expect(fixture.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
    await change.run({ actorUserId: admin, pluginId: 'sample-actor', enabled: false });
    await change.run({ actorUserId: admin, pluginId: 'sample-actor', enabled: false });
    await change.run({ actorUserId: admin, pluginId: 'sample-actor', enabled: true });

    expect(eventNames()).toEqual(['pluginInstallation.disabled', 'pluginInstallation.enabled']);
  });

  it('管理者ではないユーザーは、一覧も変更もエラーにして、何も保存しない', async () => {
    const { fixture, member, list, change } = setup();

    expect(await list.run({ actorUserId: member })).toMatchObject({
      ok: false,
      err: { type: 'NotInstanceAdminError' },
    });
    expect(await change.run({ actorUserId: member, pluginId: 'sample-actor', enabled: false })).toMatchObject({
      ok: false,
      err: { type: 'NotInstanceAdminError' },
    });
    expect(fixture.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
    expect(fixture.sqlite.prepare('SELECT * FROM domain_events WHERE aggregateName = ?').all('pluginInstallation'))
      .toEqual([]);
  });

  it.each(['missing', 'Bad Id'])(
    '登録表に無い、または除外された %s はエラーにして、何も保存しない',
    async (pluginId) => {
      const { fixture, admin, change } = setup();

      const changed = await change.run({ actorUserId: admin, pluginId, enabled: false });

      expect(changed).toMatchObject({ ok: false, err: { type: 'PluginNotRegisteredError' } });
      expect(fixture.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
    },
  );
});

describe('インスタンスで無効にしたプラグインとアクターの設定', () => {
  it('アクター向けの一覧から外し、アクターの設定の変更を拒む。再び有効にすると、アクターの選択が戻る', async () => {
    const { fixture, admin, member, change, listActorPlugins, changeActorSetting } = setup();
    await changeActorSetting.run({ userId: member, pluginId: 'sample-actor', enabled: true });

    await change.run({ actorUserId: admin, pluginId: 'sample-actor', enabled: false });

    expect((await listActorPlugins.run({ userId: member })).val).toEqual([]);
    expect(await changeActorSetting.run({ userId: member, pluginId: 'sample-actor', enabled: false })).toMatchObject({
      ok: false,
      err: { type: 'PluginNotFoundError' },
    });
    expect(fixture.sqlite.prepare('SELECT enabled FROM plugin_actor_settings').all()).toEqual([{ enabled: 1 }]);

    await change.run({ actorUserId: admin, pluginId: 'sample-actor', enabled: true });

    expect((await listActorPlugins.run({ userId: member })).val).toEqual([{
      id: 'sample-actor',
      enabled: true,
      hasActorSettings: false,
      actorSettingsValid: true,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    }]);
  });
});

describe('ResumePluginInstallation', () => {
  const insertHealth = (
    fixture: ReturnType<typeof createSqliteD1Fixture>,
    pluginId: string,
    consecutiveFailures: number,
    suspendedUntil: number | null,
  ) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until) VALUES (?, 0, 0, ?, ?)',
    ).run(pluginId, consecutiveFailures, suspendedUntil);

  it('管理者が停止中のプラグインを解除すると、期限と回数を消し、一覧が停止中でなくなり、解除のイベントを 1 件残す', async () => {
    const { fixture, admin, list, resume, eventNames } = setup();
    insertHealth(fixture, 'sample-instance', 2, 2_000_000);

    const resumed = await resume.run({ actorUserId: admin, pluginId: 'sample-instance' });

    expect(resumed).toEqual({ ok: true, val: { id: 'sample-instance', scope: 'instance', enabled: false } });
    expect(fixture.sqlite.prepare('SELECT consecutive_failures, suspended_until FROM plugin_installations').all())
      .toEqual([{ consecutive_failures: 0, suspended_until: null }]);
    expect((await list.run({ actorUserId: admin })).val?.plugins.find((plugin) => plugin.id === 'sample-instance'))
      .toMatchObject({ consecutiveFailures: 0, suspendedUntil: null });
    expect(eventNames()).toEqual(['pluginInstallation.resumed']);
    expect(
      JSON.parse(
        (fixture.sqlite.prepare('SELECT aggregateState FROM domain_events WHERE eventName = ?').get(
          'pluginInstallation.resumed',
        ) as { aggregateState: string }).aggregateState,
      ),
    ).toMatchObject({ pluginId: 'sample-instance', enabled: false });
    expect(
      fixture.sqlite.prepare('SELECT eventPayload FROM domain_events WHERE aggregateName = ?').all(
        'pluginInstallation',
      ).map((row) => JSON.parse((row as { eventPayload: string }).eventPayload)),
    ).toEqual([
      { pluginId: 'sample-instance', resumedBy: admin, resumedAt: 1_000, previousSuspendedUntil: 2_000_000 },
    ]);
  });

  it('管理者ではないユーザーは解除できず、停止を保つ', async () => {
    const { fixture, member, resume, eventNames } = setup();
    insertHealth(fixture, 'sample-instance', 0, 2_000_000);

    expect(await resume.run({ actorUserId: member, pluginId: 'sample-instance' })).toMatchObject({
      ok: false,
      err: { type: 'NotInstanceAdminError' },
    });
    expect(fixture.sqlite.prepare('SELECT suspended_until FROM plugin_installations').all()).toEqual([
      { suspended_until: 2_000_000 },
    ]);
    expect(eventNames()).toEqual([]);
  });

  it.each(['missing', 'Bad Id'])(
    '登録表に無い、または除外された %s はエラーにして、何も保存しない',
    async (pluginId) => {
      const { eventNames, admin, resume } = setup();

      expect(await resume.run({ actorUserId: admin, pluginId })).toMatchObject({
        ok: false,
        err: { type: 'PluginNotRegisteredError' },
      });
      expect(eventNames()).toEqual([]);
    },
  );

  it('行が無いプラグイン、停止していないプラグイン、期限が過ぎたプラグインはエラーにして、イベントを残さない', async () => {
    const { fixture, admin, resume, eventNames } = setup();
    const notSuspended = { ok: false, err: { type: 'PluginNotSuspendedError' } };

    expect(await resume.run({ actorUserId: admin, pluginId: 'sample-actor' })).toMatchObject(notSuspended);
    insertHealth(fixture, 'sample-actor', 3, null);
    insertHealth(fixture, 'sample-instance', 0, 500);

    expect(await resume.run({ actorUserId: admin, pluginId: 'sample-actor' })).toMatchObject(notSuspended);
    expect(await resume.run({ actorUserId: admin, pluginId: 'sample-instance' })).toMatchObject(notSuspended);
    expect(fixture.sqlite.prepare('SELECT consecutive_failures, suspended_until FROM plugin_installations').all())
      .toEqual([{ consecutive_failures: 3, suspended_until: null }, { consecutive_failures: 0, suspended_until: 500 }]);
    expect(eventNames()).toEqual([]);
  });

  it('解除の準備の後に別の停止が記録されたときは、PluginNotSuspendedError にして、新しい停止を保ち、イベントを残さない', async () => {
    const { fixture, admin, resume, eventNames } = setup((store, base) => ({
      store: (event) => {
        base.sqlite.prepare('UPDATE plugin_installations SET suspended_until = ?, consecutive_failures = 1').run(
          9_000_000,
        );
        return store.store(event);
      },
    }));
    insertHealth(fixture, 'sample-instance', 2, 2_000_000);

    expect(await resume.run({ actorUserId: admin, pluginId: 'sample-instance' })).toMatchObject({
      ok: false,
      err: { type: 'PluginNotSuspendedError' },
    });
    expect(fixture.sqlite.prepare('SELECT consecutive_failures, suspended_until FROM plugin_installations').all())
      .toEqual([{ consecutive_failures: 1, suspended_until: 9_000_000 }]);
    expect(eventNames()).toEqual([]);
  });
});
