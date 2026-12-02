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
import {
  createD1PluginInstallationResolver,
  createD1PluginInstallationsResolver,
} from '../../adaptor/d1/pluginInstallation/pluginInstallationResolver.ts';
import { actorScopedPlugin, instanceScopedPlugin } from '../../adaptor/routes/__tests__/helper/samplePlugins.ts';
import { Instant } from '../../domain/instant/instant.ts';
import { UserId } from '../../domain/user/userId.ts';
import { PluginRegistry } from '../../plugin/pluginRegistry.ts';
import { ChangePluginActorSettingUseCase } from '../changePluginActorSetting.ts';
import { ListActorPluginsUseCase } from '../listActorPlugins.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const { db } = fixture;
  const seed = createMastodonSeed(fixture);
  const alice = seed.addLocalActor('alice');
  const bob = seed.addLocalActor('bob');
  const pluginRegistry = PluginRegistry.build([actorScopedPlugin, instanceScopedPlugin]);
  const actorResolverByUserId = createD1ActorResolverByUserId(db);
  const list = ListActorPluginsUseCase.create({
    pluginRegistry,
    actorResolverByUserId,
    pluginActorSettingsResolverByActorId: createD1PluginActorSettingsResolverByActorId(db),
    pluginInstallationsResolver: createD1PluginInstallationsResolver(db),
    pluginActorSettingValuesResolverByActorId: createD1PluginActorSettingValuesResolverByActorId(db),
  });
  const change = ChangePluginActorSettingUseCase.create({
    pluginRegistry,
    actorResolverByUserId,
    pluginActorSettingResolver: createD1PluginActorSettingResolver(db),
    pluginInstallationResolver: createD1PluginInstallationResolver(db),
    pluginActorSettingChangedStore: createD1PluginActorSettingChangedStore(db),
    now: () => Instant.orThrow(1_000),
  });
  const eventNames = () =>
    (fixture.sqlite.prepare('SELECT eventName FROM domain_events WHERE aggregateName = ? ORDER BY rowid')
      .all('pluginActorSetting') as Array<{ eventName: string }>).map((row) => row.eventName);
  return {
    fixture,
    alice: { ...alice, userId: UserId.orThrow(alice.userId) },
    bob: { ...bob, userId: UserId.orThrow(bob.userId) },
    list,
    change,
    eventNames,
  };
};

describe('ChangePluginActorSetting と ListActorPlugins', () => {
  it('どのアクターも、scope が actor のプラグインだけを無効の状態で一覧する', async () => {
    const { alice, list } = setup();

    const listed = await list.run({ userId: alice.userId });

    expect(listed).toEqual({
      ok: true,
      val: [{
        id: 'sample-actor',
        enabled: false,
        hasActorSettings: false,
        actorSettingsValid: true,
        hasInstanceSecrets: false,
        hasActorSecrets: false,
        capabilities: [],
      }],
    });
  });

  it('有効にすると、そのアクターの一覧にだけ反映する', async () => {
    const { alice, bob, list, change } = setup();

    const changed = await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: true });

    expect(changed).toEqual({ ok: true, val: { id: 'sample-actor', enabled: true } });
    expect((await list.run({ userId: alice.userId })).val).toEqual([{
      id: 'sample-actor',
      enabled: true,
      hasActorSettings: false,
      actorSettingsValid: true,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    }]);
    expect((await list.run({ userId: bob.userId })).val).toEqual([{
      id: 'sample-actor',
      enabled: false,
      hasActorSettings: false,
      actorSettingsValid: true,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    }]);
  });

  it('無効に戻すと、一覧も無効に戻る', async () => {
    const { alice, list, change } = setup();
    await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: true });

    await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: false });

    expect((await list.run({ userId: alice.userId })).val).toEqual([{
      id: 'sample-actor',
      enabled: false,
      hasActorSettings: false,
      actorSettingsValid: true,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    }]);
  });

  it('状態が変わらない操作は、イベントを残さない（冪等）', async () => {
    const { alice, change, eventNames } = setup();

    await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: false });
    await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: true });
    await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: true });
    await change.run({ userId: alice.userId, pluginId: 'sample-actor', enabled: false });

    expect(eventNames()).toEqual(['pluginActorSetting.enabled', 'pluginActorSetting.disabled']);
  });

  it.each(['missing', 'sample-instance'])(
    '登録表に無いプラグイン、または scope が instance のプラグイン %s はエラーにして、何も保存しない',
    async (pluginId) => {
      const { fixture, alice, change } = setup();

      const changed = await change.run({ userId: alice.userId, pluginId, enabled: true });

      expect(changed).toMatchObject({ ok: false, err: { type: 'PluginNotFoundError' } });
      expect(fixture.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
      expect(fixture.sqlite.prepare('SELECT * FROM domain_events WHERE aggregateName = ?').all('pluginActorSetting'))
        .toEqual([]);
    },
  );

  it('ローカルのアクターを持たないユーザーはエラーにして、何も保存しない', async () => {
    const { fixture, change, list } = setup();
    const stranger = UserId.generate();

    expect(await change.run({ userId: stranger, pluginId: 'sample-actor', enabled: true })).toMatchObject({
      ok: false,
      err: { type: 'UserNotFoundError' },
    });
    expect(await list.run({ userId: stranger })).toMatchObject({ ok: false });
    expect(fixture.sqlite.prepare('SELECT * FROM plugin_actor_settings').all()).toEqual([]);
  });
});
