import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { PluginActorSetting, PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import { createD1PluginActorSettingChangedStore } from '../pluginActorSetting/pluginActorSettingChangedStore.ts';
import {
  createD1PluginActorSettingResolver,
  createD1PluginActorSettingsResolverByActorId,
} from '../pluginActorSetting/pluginActorSettingResolver.ts';
import { createD1PluginEnabledActorsResolver } from '../pluginActorSetting/pluginEnabledActorsResolver.ts';
import { createMastodonSeed } from './mastodonSeed.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  return {
    fixture,
    alice: seed.addLocalActor('alice'),
    bob: seed.addLocalActor('bob'),
    resolver: createD1PluginActorSettingResolver(fixture.db),
    resolverByActorId: createD1PluginActorSettingsResolverByActorId(fixture.db),
    store: createD1PluginActorSettingChangedStore(fixture.db),
  };
};

const change = (pluginId: string, actorId: string, enabled: boolean, at: number) =>
  PluginActorSetting.change(
    { pluginId: PluginId.orThrow(pluginId), actorId: actorId as never, enabled },
    Instant.orThrow(at),
  );

describe('プラグインのアクター別設定の Resolver と Store', () => {
  it('保存していなければ undefined と空の一覧を返す', async () => {
    const { alice, resolver, resolverByActorId } = setup();

    expect((await resolver.resolve({ pluginId: PluginId.orThrow('one'), actorId: alice.actorId as never })).val)
      .toBeUndefined();
    expect((await resolverByActorId.resolve(alice.actorId as never)).val).toEqual([]);
  });

  it('保存した有効状態を、プラグインとアクターの組で読み戻す', async () => {
    const { alice, bob, resolver, store } = setup();

    await store.store(change('one', alice.actorId, true, 1_000));

    const own = (await resolver.resolve({ pluginId: PluginId.orThrow('one'), actorId: alice.actorId as never })).val;
    const otherActor = await resolver.resolve({ pluginId: PluginId.orThrow('one'), actorId: bob.actorId as never });
    const otherPlugin = await resolver.resolve({ pluginId: PluginId.orThrow('two'), actorId: alice.actorId as never });
    expect(own).toEqual({ pluginId: 'one', actorId: alice.actorId, enabled: true, updatedAt: 1_000 });
    expect(otherActor.val).toBeUndefined();
    expect(otherPlugin.val).toBeUndefined();
  });

  it('2 回目の保存は行を増やさず、有効状態と更新日時を上書きして、設定の JSON を保つ', async () => {
    const { fixture, alice, resolver, store } = setup();
    await store.store(change('one', alice.actorId, true, 1_000));
    fixture.sqlite.prepare('UPDATE plugin_actor_settings SET settings = ?').run('{"feedUrls":["https://example.com"]}');

    await store.store(change('one', alice.actorId, false, 5_000));

    const saved = (await resolver.resolve({ pluginId: PluginId.orThrow('one'), actorId: alice.actorId as never })).val;
    expect(saved).toMatchObject({ enabled: false, updatedAt: 5_000 });
    expect(fixture.sqlite.prepare('SELECT enabled, settings, updated_at FROM plugin_actor_settings').all()).toEqual([
      { enabled: 0, settings: '{"feedUrls":["https://example.com"]}', updated_at: 5_000 },
    ]);
  });

  it('新しい行の設定の JSON は、既定で空のオブジェクトになる', async () => {
    const { fixture, alice, store } = setup();

    await store.store(change('one', alice.actorId, true, 1_000));

    expect(fixture.sqlite.prepare('SELECT settings FROM plugin_actor_settings').all()).toEqual([{ settings: '{}' }]);
  });

  it('アクターの一覧は、そのアクターの行だけを plugin_id の順に返す', async () => {
    const { alice, bob, resolverByActorId, store } = setup();
    await store.store(
      change('two', alice.actorId, true, 1_000),
      change('one', alice.actorId, false, 2_000),
      change('one', bob.actorId, true, 3_000),
    );

    const list = (await resolverByActorId.resolve(alice.actorId as never)).val;

    expect(list.map((setting) => [setting.pluginId, setting.enabled])).toEqual([['one', false], ['two', true]]);
  });

  it('保存のたびに、状態と同じ名前のドメインイベントを残す', async () => {
    const { fixture, alice, store } = setup();

    await store.store(change('one', alice.actorId, true, 1_000));
    await store.store(change('one', alice.actorId, false, 5_000));

    expect(
      fixture.sqlite.prepare('SELECT eventName, aggregateId FROM domain_events WHERE aggregateName = ? ORDER BY rowid')
        .all('pluginActorSetting'),
    ).toEqual([
      {
        eventName: 'pluginActorSetting.enabled',
        aggregateId: JSON.stringify({ pluginId: 'one', actorId: alice.actorId }),
      },
      {
        eventName: 'pluginActorSetting.disabled',
        aggregateId: JSON.stringify({ pluginId: 'one', actorId: alice.actorId }),
      },
    ]);
  });

  it('同じ (プラグイン, アクター) の行を直接 2 つ入れることはできない', async () => {
    const { fixture, alice, store } = setup();
    await store.store(change('one', alice.actorId, true, 1_000));

    expect(() =>
      fixture.sqlite.prepare(
        'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, updated_at) VALUES (?, ?, 1, 0)',
      )
        .run('one', alice.actorId)
    ).toThrow();
  });
});

describe('プラグインを有効にしたアクターの Resolver', () => {
  it('指定したプラグインを有効にしたアクターだけを返し、無効のアクターと別のプラグインは含めない', async () => {
    const fixture = createSqliteD1Fixture();
    fixtures.push(fixture);
    const seed = createMastodonSeed(fixture);
    const alice = seed.addLocalActor('alice');
    const bob = seed.addLocalActor('bob');
    const carol = seed.addLocalActor('carol');
    const store = createD1PluginActorSettingChangedStore(fixture.db);
    await store.store(
      change('one', alice.actorId, true, 1_000),
      change('one', bob.actorId, true, 1_000),
      change('one', carol.actorId, false, 1_000),
      change('two', carol.actorId, true, 1_000),
    );

    const enabled = (await createD1PluginEnabledActorsResolver(fixture.db).resolve(PluginId.orThrow('one'))).val;

    expect([...enabled].sort()).toEqual([alice.actorId, bob.actorId].sort());
  });
});
