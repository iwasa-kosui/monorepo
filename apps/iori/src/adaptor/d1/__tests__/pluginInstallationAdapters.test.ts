import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import { PluginInstallation } from '../../../domain/pluginInstallation/pluginInstallation.ts';
import { createD1PluginInstallationChangedStore } from '../pluginInstallation/pluginInstallationChangedStore.ts';
import {
  createD1PluginInstallationResolver,
  createD1PluginInstallationsResolver,
} from '../pluginInstallation/pluginInstallationResolver.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  return {
    fixture,
    resolver: createD1PluginInstallationResolver(fixture.db),
    listResolver: createD1PluginInstallationsResolver(fixture.db),
    store: createD1PluginInstallationChangedStore(fixture.db),
  };
};

const change = (pluginId: string, enabled: boolean, at: number) =>
  PluginInstallation.change({ pluginId: PluginId.orThrow(pluginId), enabled }, Instant.orThrow(at));

describe('プラグインのインスタンスでの有効状態の Resolver と Store', () => {
  it('保存していなければ undefined と空の一覧を返す', async () => {
    const { resolver, listResolver } = setup();

    expect((await resolver.resolve(PluginId.orThrow('one'))).val).toBeUndefined();
    expect((await listResolver.resolve()).val).toEqual([]);
  });

  it('保存した有効状態を、プラグインの id ごとに読み戻す', async () => {
    const { resolver, store } = setup();

    await store.store(change('one', false, 1_000));

    expect((await resolver.resolve(PluginId.orThrow('one'))).val).toEqual({
      pluginId: 'one',
      enabled: false,
      updatedAt: 1_000,
    });
    expect((await resolver.resolve(PluginId.orThrow('two'))).val).toBeUndefined();
  });

  it('2 回目の保存は行を増やさず、有効状態と更新日時を上書きして、設定の JSON を保つ', async () => {
    const { fixture, resolver, store } = setup();
    await store.store(change('one', false, 1_000));
    fixture.sqlite.prepare('UPDATE plugin_installations SET settings = ?').run('{"region":"jp"}');

    await store.store(change('one', true, 5_000));

    expect((await resolver.resolve(PluginId.orThrow('one'))).val).toMatchObject({ enabled: true, updatedAt: 5_000 });
    expect(fixture.sqlite.prepare('SELECT enabled, settings, updated_at FROM plugin_installations').all()).toEqual([
      { enabled: 1, settings: '{"region":"jp"}', updated_at: 5_000 },
    ]);
  });

  it('新しい行の設定の JSON は、既定で空のオブジェクトになる', async () => {
    const { fixture, store } = setup();

    await store.store(change('one', false, 1_000));

    expect(fixture.sqlite.prepare('SELECT settings FROM plugin_installations').all()).toEqual([{ settings: '{}' }]);
  });

  it('一覧は plugin_id の順に全部の行を返す', async () => {
    const { listResolver, store } = setup();
    await store.store(change('two', false, 1_000), change('one', true, 2_000));

    const list = (await listResolver.resolve()).val;

    expect(list.map((installation) => [installation.pluginId, installation.enabled])).toEqual([
      ['one', true],
      ['two', false],
    ]);
  });

  it('保存のたびに、状態と同じ名前のドメインイベントを残す', async () => {
    const { fixture, store } = setup();

    await store.store(change('one', false, 1_000));
    await store.store(change('one', true, 5_000));

    expect(
      fixture.sqlite.prepare('SELECT eventName, aggregateId FROM domain_events WHERE aggregateName = ? ORDER BY rowid')
        .all('pluginInstallation'),
    ).toEqual([
      { eventName: 'pluginInstallation.disabled', aggregateId: JSON.stringify('one') },
      { eventName: 'pluginInstallation.enabled', aggregateId: JSON.stringify('one') },
    ]);
  });

  it('同じ plugin_id の行を直接 2 つ入れることはできない', async () => {
    const { fixture, store } = setup();
    await store.store(change('one', false, 1_000));

    expect(() =>
      fixture.sqlite.prepare('INSERT INTO plugin_installations(plugin_id, enabled, updated_at) VALUES (?, 1, 0)')
        .run('one')
    ).toThrow();
  });
});
