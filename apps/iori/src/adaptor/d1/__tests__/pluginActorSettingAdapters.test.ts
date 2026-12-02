import { afterEach, describe, expect, it, vi } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { PluginActorSetting, PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import { createD1PluginActorSettingChangedStore } from '../pluginActorSetting/pluginActorSettingChangedStore.ts';
import { createD1PluginActorSettingEncryptedValuesResolver } from '../pluginActorSetting/pluginActorSettingEncryptedValuesResolver.ts';
import {
  createD1PluginActorSettingSecretDeletedStore,
  createD1PluginActorSettingSecretSetStore,
} from '../pluginActorSetting/pluginActorSettingEncryptedValueStores.ts';
import {
  createD1PluginActorSettingResolver,
  createD1PluginActorSettingsResolverByActorId,
} from '../pluginActorSetting/pluginActorSettingResolver.ts';
import { createD1PluginActorSettingSettingsChangedStore } from '../pluginActorSetting/pluginActorSettingSettingsChangedStore.ts';
import {
  createD1PluginActorSettingValuesResolver,
  createD1PluginActorSettingValuesResolverByActorId,
} from '../pluginActorSetting/pluginActorSettingValuesResolver.ts';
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

describe('プラグインのアクター別設定の値の Resolver と Store', () => {
  const setupSettings = () => {
    const base = setup();
    return {
      ...base,
      settingsStore: createD1PluginActorSettingSettingsChangedStore(base.fixture.db),
      valuesResolver: createD1PluginActorSettingValuesResolver(base.fixture.db),
      valuesResolverByActorId: createD1PluginActorSettingValuesResolverByActorId(base.fixture.db),
    };
  };
  const changeSettings = (
    pluginId: string,
    actorId: string,
    enabled: boolean,
    settings: Record<string, unknown>,
    at: number,
  ) =>
    PluginActorSetting.changeSettings(
      { pluginId: PluginId.orThrow(pluginId), actorId: actorId as never, enabled, settings },
      Instant.orThrow(at),
    );
  const key = (pluginId: string, actorId: string) => ({
    pluginId: PluginId.orThrow(pluginId),
    actorId: actorId as never,
  });

  it('保存していないアクターの設定は、空のオブジェクトとして読み、一覧は空になる', async () => {
    const { alice, valuesResolver, valuesResolverByActorId } = setupSettings();

    expect((await valuesResolver.resolve(key('one', alice.actorId))).val).toEqual({});
    expect((await valuesResolverByActorId.resolve(alice.actorId as never)).val).toEqual([]);
  });

  it('行が無いアクターに保存すると、イベントの有効状態（既定は無効）で行を作り、設定を JSON で往復させる', async () => {
    const { alice, bob, settingsStore, valuesResolver, resolver } = setupSettings();

    await settingsStore.store(changeSettings('one', alice.actorId, false, { nickname: 'a', notify: true }, 1_000));

    expect((await valuesResolver.resolve(key('one', alice.actorId))).val).toEqual({ nickname: 'a', notify: true });
    expect((await valuesResolver.resolve(key('one', bob.actorId))).val).toEqual({});
    expect((await resolver.resolve(key('one', alice.actorId))).val).toMatchObject({ enabled: false, updatedAt: 1_000 });
  });

  it('設定の保存は、有効状態を上書きせず、有効状態の保存は、設定を消さない', async () => {
    const { alice, settingsStore, store, valuesResolver, resolver } = setupSettings();
    await store.store(change('one', alice.actorId, true, 1_000));

    await settingsStore.store(changeSettings('one', alice.actorId, false, { nickname: 'a' }, 2_000));
    expect((await resolver.resolve(key('one', alice.actorId))).val).toMatchObject({ enabled: true, updatedAt: 2_000 });

    await store.store(change('one', alice.actorId, false, 3_000));
    expect((await valuesResolver.resolve(key('one', alice.actorId))).val).toEqual({ nickname: 'a' });
  });

  it('アクターごとの一覧は、そのアクターの行だけを plugin_id の順に返す', async () => {
    const { alice, bob, settingsStore, valuesResolverByActorId } = setupSettings();
    await settingsStore.store(
      changeSettings('two', alice.actorId, false, { n: 2 }, 1_000),
      changeSettings('one', alice.actorId, false, { n: 1 }, 1_000),
      changeSettings('one', bob.actorId, false, { n: 9 }, 1_000),
    );

    expect((await valuesResolverByActorId.resolve(alice.actorId as never)).val).toEqual([
      { pluginId: 'one', settings: { n: 1 } },
      { pluginId: 'two', settings: { n: 2 } },
    ]);
  });

  it('保存のたびに、設定の変更のドメインイベントを残す', async () => {
    const { fixture, alice, settingsStore } = setupSettings();

    await settingsStore.store(changeSettings('one', alice.actorId, false, { nickname: 'a' }, 1_000));

    expect(fixture.sqlite.prepare('SELECT eventName FROM domain_events').all()).toEqual([
      { eventName: 'pluginActorSetting.settingsChanged' },
    ]);
  });
});

describe('プラグインのアクター別の秘密値の Resolver と Store', () => {
  const setupSecrets = () => {
    const base = setup();
    return {
      ...base,
      setStore: createD1PluginActorSettingSecretSetStore(base.fixture.db),
      deletedStore: createD1PluginActorSettingSecretDeletedStore(base.fixture.db),
      settingsStore: createD1PluginActorSettingSettingsChangedStore(base.fixture.db),
      encryptedResolver: createD1PluginActorSettingEncryptedValuesResolver(base.fixture.db),
    };
  };
  const key = (pluginId: string, actorId: string) => ({
    pluginId: PluginId.orThrow(pluginId),
    actorId: actorId as never,
  });
  const secretInput = (pluginId: string, actorId: string, enabled: boolean, name: string) => ({
    pluginId: PluginId.orThrow(pluginId),
    actorId: actorId as never,
    enabled,
    name,
  });
  const encrypted = (label: string) => ({ ciphertext: `ct-${label}`, iv: `iv-${label}`, keyVersion: 1 });

  it('保存していないアクターの暗号化値は、空のオブジェクトとして読む', async () => {
    const { alice, encryptedResolver } = setupSecrets();

    expect((await encryptedResolver.resolve(key('one', alice.actorId))).val).toEqual({});
  });

  it.each([
    ['JSON ではない', '{"API_KEY":'],
    ['暗号化値の形ではない', '{"API_KEY":"plain-text-secret"}'],
  ])(
    'secrets 列が壊れている（%s）ときは、例外にせず空のオブジェクトとして読み、pluginId と actorId だけの警告を出す',
    async (_label, column) => {
      const { fixture, alice, encryptedResolver } = setupSecrets();
      fixture.sqlite.prepare(
        'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, secrets, updated_at) VALUES (?, ?, 1, ?, 0)',
      ).run('one', alice.actorId, column);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      const resolved = (await encryptedResolver.resolve(key('one', alice.actorId))).val;

      expect(resolved).toEqual({});
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        JSON.stringify({ event: 'plugin_actor_secrets_column_invalid', pluginId: 'one', actorId: alice.actorId }),
      );
      warn.mockRestore();
    },
  );

  it('行が無いアクターに保存すると、無効の行を作り、暗号化値を往復させ、別のアクターと別のプラグインには見せない', async () => {
    const { alice, bob, setStore, encryptedResolver, resolver } = setupSecrets();

    await setStore.store(
      PluginActorSetting.setSecret(secretInput('one', alice.actorId, false, 'API_KEY'), Instant.orThrow(1_000)),
      encrypted('a'),
    );

    expect((await encryptedResolver.resolve(key('one', alice.actorId))).val).toEqual({ API_KEY: encrypted('a') });
    expect((await encryptedResolver.resolve(key('one', bob.actorId))).val).toEqual({});
    expect((await encryptedResolver.resolve(key('two', alice.actorId))).val).toEqual({});
    expect((await resolver.resolve(key('one', alice.actorId))).val).toMatchObject({ enabled: false, updatedAt: 1_000 });
  });

  it('秘密値の保存は、有効状態と設定を消さず、同じ名前は上書きし、別の名前は残す', async () => {
    const { fixture, alice, store, settingsStore, setStore, encryptedResolver, resolver } = setupSecrets();
    await store.store(change('one', alice.actorId, true, 1_000));
    await settingsStore.store(
      PluginActorSetting.changeSettings(
        { pluginId: PluginId.orThrow('one'), actorId: alice.actorId as never, enabled: true, settings: { n: 1 } },
        Instant.orThrow(1_500),
      ),
    );

    await setStore.store(
      PluginActorSetting.setSecret(secretInput('one', alice.actorId, false, 'API_KEY'), Instant.orThrow(2_000)),
      encrypted('a'),
    );
    await setStore.store(
      PluginActorSetting.setSecret(secretInput('one', alice.actorId, false, '2ND_KEY'), Instant.orThrow(3_000)),
      encrypted('b'),
    );
    await setStore.store(
      PluginActorSetting.setSecret(secretInput('one', alice.actorId, false, 'API_KEY'), Instant.orThrow(4_000)),
      encrypted('c'),
    );

    expect((await encryptedResolver.resolve(key('one', alice.actorId))).val).toEqual({
      API_KEY: encrypted('c'),
      '2ND_KEY': encrypted('b'),
    });
    expect((await resolver.resolve(key('one', alice.actorId))).val).toMatchObject({ enabled: true, updatedAt: 4_000 });
    expect(fixture.sqlite.prepare('SELECT settings FROM plugin_actor_settings').all()).toEqual([
      { settings: '{"n":1}' },
    ]);
  });

  it('有効状態の保存と設定の保存は、保存済みの暗号化値を消さない', async () => {
    const { alice, store, settingsStore, setStore, encryptedResolver } = setupSecrets();
    await setStore.store(
      PluginActorSetting.setSecret(secretInput('one', alice.actorId, false, 'API_KEY'), Instant.orThrow(1_000)),
      encrypted('a'),
    );

    await store.store(change('one', alice.actorId, true, 2_000));
    await settingsStore.store(
      PluginActorSetting.changeSettings(
        { pluginId: PluginId.orThrow('one'), actorId: alice.actorId as never, enabled: true, settings: { n: 2 } },
        Instant.orThrow(3_000),
      ),
    );

    expect((await encryptedResolver.resolve(key('one', alice.actorId))).val).toEqual({ API_KEY: encrypted('a') });
  });

  it('削除は指定した名前だけを消し、有効状態と設定と別の名前を残す。行が無くても無効の行を作る', async () => {
    const { fixture, alice, bob, store, setStore, deletedStore, encryptedResolver, resolver } = setupSecrets();
    await store.store(change('one', alice.actorId, true, 1_000));
    for (const name of ['API_KEY', 'OTHER']) {
      await setStore.store(
        PluginActorSetting.setSecret(secretInput('one', alice.actorId, true, name), Instant.orThrow(2_000)),
        encrypted(name),
      );
    }

    await deletedStore.store(
      PluginActorSetting.deleteSecret(secretInput('one', alice.actorId, true, 'API_KEY'), Instant.orThrow(3_000)),
      PluginActorSetting.deleteSecret(secretInput('one', bob.actorId, false, 'API_KEY'), Instant.orThrow(3_000)),
    );

    expect((await encryptedResolver.resolve(key('one', alice.actorId))).val).toEqual({ OTHER: encrypted('OTHER') });
    expect((await resolver.resolve(key('one', alice.actorId))).val).toMatchObject({ enabled: true, updatedAt: 3_000 });
    expect((await resolver.resolve(key('one', bob.actorId))).val).toMatchObject({ enabled: false });
    expect(fixture.sqlite.prepare('SELECT count(*) n FROM plugin_actor_settings').get()).toEqual({ n: 2 });
  });

  it('ドメインイベントには、名前だけを残し、暗号文と IV を残さない', async () => {
    const { fixture, alice, setStore, deletedStore } = setupSecrets();

    await setStore.store(
      PluginActorSetting.setSecret(secretInput('one', alice.actorId, false, 'API_KEY'), Instant.orThrow(1_000)),
      encrypted('leak-check'),
    );
    await deletedStore.store(
      PluginActorSetting.deleteSecret(secretInput('one', alice.actorId, false, 'API_KEY'), Instant.orThrow(2_000)),
    );

    const rows = fixture.sqlite.prepare('SELECT eventName, eventPayload FROM domain_events ORDER BY rowid')
      .all() as Array<
        { eventName: string; eventPayload: string }
      >;
    expect(rows.map((row) => row.eventName)).toEqual([
      'pluginActorSetting.secretSet',
      'pluginActorSetting.secretDeleted',
    ]);
    expect(JSON.parse(rows[0]!.eventPayload)).toEqual({
      pluginId: 'one',
      actorId: alice.actorId,
      name: 'API_KEY',
      updatedAt: 1_000,
    });
    expect(rows.map((row) => row.eventPayload).join('\n')).not.toContain('leak-check');
  });
});
