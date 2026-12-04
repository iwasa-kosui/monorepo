import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PLUGIN_FAILURE_SUSPEND_THRESHOLD,
  PluginInstallation,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import { UserId } from '../../../domain/user/userId.ts';
import { createD1PluginInstallationChangedStore } from '../pluginInstallation/pluginInstallationChangedStore.ts';
import {
  createD1PluginFailureCounter,
  createD1PluginInstallationSuspendedStore,
} from '../pluginInstallation/pluginInstallationFailureStore.ts';
import {
  createD1PluginInstallationHealthResolver,
  createD1PluginInstallationHealthsResolver,
} from '../pluginInstallation/pluginInstallationHealthResolver.ts';
import {
  createD1PluginInstallationResolver,
  createD1PluginInstallationsResolver,
} from '../pluginInstallation/pluginInstallationResolver.ts';
import { createD1PluginInstallationResumedStore } from '../pluginInstallation/pluginInstallationResumedStore.ts';
import { createD1PluginInstallationSettingsChangedStore } from '../pluginInstallation/pluginInstallationSettingsChangedStore.ts';
import {
  createD1PluginInstallationSettingsValuesListResolver,
  createD1PluginInstallationSettingsValuesResolver,
} from '../pluginInstallation/pluginInstallationSettingsValuesResolver.ts';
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

describe('プラグインの連続の失敗の数え方', () => {
  const setupCounter = () => {
    const base = setup();
    return {
      ...base,
      counter: createD1PluginFailureCounter(base.fixture.db),
      suspendedStore: createD1PluginInstallationSuspendedStore(base.fixture.db),
      healthResolver: createD1PluginInstallationHealthResolver(base.fixture.db),
      healthsResolver: createD1PluginInstallationHealthsResolver(base.fixture.db),
    };
  };
  const one = PluginId.orThrow('one');
  const failUntilThreshold = async (counter: ReturnType<typeof createD1PluginFailureCounter>) => {
    for (let index = 0; index < PLUGIN_FAILURE_SUSPEND_THRESHOLD; index += 1) {
      await counter.recordFailure(one, Instant.orThrow(1_000 + index));
    }
  };

  it('行が無いプラグインの最初の失敗は、有効な行を作って 1 と数える', async () => {
    const { fixture, counter, healthResolver } = setupCounter();

    const failures = (await counter.recordFailure(one, Instant.orThrow(1_000))).val;

    expect(failures).toBe(1);
    expect(
      fixture.sqlite.prepare('SELECT enabled, settings, updated_at, consecutive_failures FROM plugin_installations')
        .all(),
    )
      .toEqual([{ enabled: 1, settings: '{}', updated_at: 1_000, consecutive_failures: 1 }]);
    expect((await healthResolver.resolve(one)).val).toEqual({
      pluginId: 'one',
      consecutiveFailures: 1,
      suspendedUntil: undefined,
    });
  });

  it('既にある行の失敗は、有効状態・設定・更新日時を上書きせず、回数だけを増やす', async () => {
    const { fixture, store, counter } = setupCounter();
    await store.store(change('one', false, 1_000));
    fixture.sqlite.prepare('UPDATE plugin_installations SET settings = ?').run('{"region":"jp"}');

    await counter.recordFailure(one, Instant.orThrow(9_000));
    const failures = (await counter.recordFailure(one, Instant.orThrow(9_500))).val;

    expect(failures).toBe(2);
    expect(
      fixture.sqlite.prepare('SELECT enabled, settings, updated_at, consecutive_failures FROM plugin_installations')
        .all(),
    )
      .toEqual([{ enabled: 0, settings: '{"region":"jp"}', updated_at: 1_000, consecutive_failures: 2 }]);
  });

  it('成功は回数を 0 に戻し、行が無いプラグインには行を作らない', async () => {
    const { fixture, counter } = setupCounter();

    await counter.recordSuccess(one);
    expect(fixture.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);

    await counter.recordFailure(one, Instant.orThrow(1_000));
    await counter.recordFailure(one, Instant.orThrow(2_000));
    await counter.recordSuccess(one);

    expect(fixture.sqlite.prepare('SELECT consecutive_failures FROM plugin_installations').all()).toEqual([
      { consecutive_failures: 0 },
    ]);
  });

  it('停止は、停止の期限と更新日時を書き、回数を 0 に戻して、有効状態と設定を保ち、イベントを残す', async () => {
    const { fixture, counter, suspendedStore, healthsResolver } = setupCounter();
    await failUntilThreshold(counter);
    fixture.sqlite.prepare('UPDATE plugin_installations SET settings = ?').run('{"region":"jp"}');

    await suspendedStore.store(
      PluginInstallation.suspend({ pluginId: one, lastError: 'boom' }, Instant.orThrow(10_000)),
    );

    expect(
      fixture.sqlite.prepare(
        'SELECT enabled, settings, updated_at, consecutive_failures, suspended_until FROM plugin_installations',
      ).all(),
    )
      .toEqual([{
        enabled: 1,
        settings: '{"region":"jp"}',
        updated_at: 10_000,
        consecutive_failures: 0,
        suspended_until: 3_610_000,
      }]);
    expect((await healthsResolver.resolve()).val).toEqual([
      { pluginId: 'one', consecutiveFailures: 0, suspendedUntil: 3_610_000 },
    ]);
    const events = fixture.sqlite.prepare(
      'SELECT eventName, aggregateId, eventPayload FROM domain_events WHERE aggregateName = ?',
    ).all('pluginInstallation');
    expect(events).toEqual([
      {
        eventName: 'pluginInstallation.suspended',
        aggregateId: JSON.stringify('one'),
        eventPayload: JSON.stringify({ suspendedUntil: 3_610_000, lastError: 'boom' }),
      },
    ]);
  });

  it('回数が閾値に達していない行は停止せず、イベントも残さない', async () => {
    const { fixture, counter, suspendedStore } = setupCounter();
    await counter.recordFailure(one, Instant.orThrow(1_000));

    await suspendedStore.store(
      PluginInstallation.suspend({ pluginId: one, lastError: 'boom' }, Instant.orThrow(10_000)),
    );

    expect(
      fixture.sqlite.prepare('SELECT updated_at, consecutive_failures, suspended_until FROM plugin_installations')
        .all(),
    )
      .toEqual([{ updated_at: 1_000, consecutive_failures: 1, suspended_until: null }]);
    expect(fixture.sqlite.prepare('SELECT * FROM domain_events').all()).toEqual([]);
  });

  it('閾値をまたいだ 2 件の失敗がそれぞれ停止を記録しても、停止のイベントは 1 件で、先の停止の期限を保つ', async () => {
    const { fixture, counter, suspendedStore } = setupCounter();
    await failUntilThreshold(counter);
    await counter.recordFailure(one, Instant.orThrow(5_000));

    await suspendedStore.store(
      PluginInstallation.suspend({ pluginId: one, lastError: 'first' }, Instant.orThrow(10_000)),
    );
    await suspendedStore.store(
      PluginInstallation.suspend({ pluginId: one, lastError: 'second' }, Instant.orThrow(20_000)),
    );

    expect(
      fixture.sqlite.prepare('SELECT eventPayload FROM domain_events WHERE eventName = ?').all(
        'pluginInstallation.suspended',
      ),
    )
      .toEqual([{ eventPayload: JSON.stringify({ suspendedUntil: 3_610_000, lastError: 'first' }) }]);
    expect(
      fixture.sqlite.prepare('SELECT updated_at, consecutive_failures, suspended_until FROM plugin_installations')
        .all(),
    )
      .toEqual([{ updated_at: 10_000, consecutive_failures: 0, suspended_until: 3_610_000 }]);
  });

  it('管理者が有効状態を変えても、連続の失敗の回数と停止の期限は消えない', async () => {
    const { fixture, store, counter, suspendedStore } = setupCounter();
    await failUntilThreshold(counter);
    await suspendedStore.store(
      PluginInstallation.suspend({ pluginId: one, lastError: 'boom' }, Instant.orThrow(10_000)),
    );
    await counter.recordFailure(one, Instant.orThrow(11_000));

    await store.store(change('one', false, 20_000));

    expect(
      fixture.sqlite.prepare('SELECT enabled, consecutive_failures, suspended_until FROM plugin_installations').all(),
    )
      .toEqual([{ enabled: 0, consecutive_failures: 1, suspended_until: 3_610_000 }]);
  });
});

describe('プラグインの停止の解除', () => {
  const one = PluginId.orThrow('one');
  const admin = UserId.orThrow('00000000-0000-4000-8000-000000000001');
  const setupResume = async () => {
    const base = setup();
    const counter = createD1PluginFailureCounter(base.fixture.db);
    for (let index = 0; index < PLUGIN_FAILURE_SUSPEND_THRESHOLD; index += 1) {
      await counter.recordFailure(one, Instant.orThrow(1_000 + index));
    }
    const suspendedEvent = PluginInstallation.suspend({ pluginId: one, lastError: 'boom' }, Instant.orThrow(10_000));
    await createD1PluginInstallationSuspendedStore(base.fixture.db).store(suspendedEvent);
    base.fixture.sqlite.prepare('UPDATE plugin_installations SET settings = ?, enabled = 0').run('{"region":"jp"}');
    return {
      ...base,
      resumedStore: createD1PluginInstallationResumedStore(base.fixture.db),
      suspended: PluginInstallation.suspendedHealthOf(suspendedEvent),
    };
  };
  const resumeAt = (suspended: Parameters<typeof PluginInstallation.resume>[1], at: number) => {
    const disabled =
      PluginInstallation.change({ pluginId: one, enabled: false }, Instant.orThrow(1_000)).aggregateState;
    const resumed = PluginInstallation.resume(disabled, suspended, { resumedBy: admin }, Instant.orThrow(at));
    if (!resumed.ok) throw new Error('resume failed');
    return resumed.val.event;
  };
  const resumedEvents = (fixture: ReturnType<typeof createSqliteD1Fixture>) =>
    fixture.sqlite.prepare('SELECT eventPayload FROM domain_events WHERE eventName = ?').all(
      'pluginInstallation.resumed',
    );

  it('停止中の行は、停止の期限を消して回数を 0 にし、有効状態と設定を保ち、解除のイベントを残す', async () => {
    const { fixture, resumedStore, suspended } = await setupResume();

    const stored = await resumedStore.store(resumeAt(suspended, 20_000));

    expect(stored).toEqual({ ok: true, val: true });
    expect(
      fixture.sqlite.prepare(
        'SELECT enabled, settings, updated_at, consecutive_failures, suspended_until FROM plugin_installations',
      ).all(),
    )
      .toEqual([{
        enabled: 0,
        settings: '{"region":"jp"}',
        updated_at: 20_000,
        consecutive_failures: 0,
        suspended_until: null,
      }]);
    expect(resumedEvents(fixture)).toEqual([{
      eventPayload: JSON.stringify({
        pluginId: 'one',
        resumedBy: admin,
        resumedAt: 20_000,
        previousSuspendedUntil: 3_610_000,
      }),
    }]);
  });

  it('既に解除した行と行が無いプラグインには、何も書かず、2 件目のイベントも残さない', async () => {
    const { fixture, resumedStore, suspended } = await setupResume();
    const event = resumeAt(suspended, 20_000);
    await resumedStore.store(event);

    expect(await resumedStore.store(event)).toEqual({ ok: true, val: false });
    expect(resumedEvents(fixture)).toHaveLength(1);

    fixture.sqlite.prepare('DELETE FROM plugin_installations').run();
    fixture.sqlite.prepare('DELETE FROM domain_events').run();

    expect(await resumedStore.store(event)).toEqual({ ok: true, val: false });
    expect(fixture.sqlite.prepare('SELECT * FROM plugin_installations').all()).toEqual([]);
    expect(resumedEvents(fixture)).toEqual([]);
  });

  it('解除の準備の後に別の停止が記録された行には、古い停止の解除を書かない', async () => {
    const { fixture, resumedStore, suspended } = await setupResume();
    const event = resumeAt(suspended, 20_000);
    fixture.sqlite.prepare('UPDATE plugin_installations SET suspended_until = ?, consecutive_failures = 1').run(
      9_000_000,
    );

    const stored = await resumedStore.store(event);

    expect(stored).toEqual({ ok: true, val: false });
    expect(
      fixture.sqlite.prepare('SELECT consecutive_failures, suspended_until FROM plugin_installations').all(),
    )
      .toEqual([{ consecutive_failures: 1, suspended_until: 9_000_000 }]);
    expect(resumedEvents(fixture)).toEqual([]);
  });
});

describe('プラグインのインスタンス設定の Resolver と Store', () => {
  const setupSettings = () => {
    const base = setup();
    return {
      ...base,
      settingsStore: createD1PluginInstallationSettingsChangedStore(base.fixture.db),
      valuesResolver: createD1PluginInstallationSettingsValuesResolver(base.fixture.db),
      valuesListResolver: createD1PluginInstallationSettingsValuesListResolver(base.fixture.db),
    };
  };
  const one = PluginId.orThrow('one');
  const changeSettings = (enabled: boolean, settings: Record<string, unknown>, at: number) =>
    PluginInstallation.changeSettings({ pluginId: one, enabled, settings }, Instant.orThrow(at));

  it('保存していないプラグインの設定は、空のオブジェクトとして読む', async () => {
    const { valuesResolver, valuesListResolver } = setupSettings();

    expect((await valuesResolver.resolve(one)).val).toEqual({});
    expect((await valuesListResolver.resolve()).val).toEqual([]);
  });

  it('行が無いプラグインに保存すると、イベントの有効状態で行を作り、設定を JSON で往復させる', async () => {
    const { fixture, settingsStore, valuesResolver, resolver } = setupSettings();

    await settingsStore.store(changeSettings(true, { greeting: 'hi', tags: ['a', 'b'], limit: 3 }, 1_000));

    expect((await valuesResolver.resolve(one)).val).toEqual({ greeting: 'hi', tags: ['a', 'b'], limit: 3 });
    expect((await resolver.resolve(one)).val).toEqual({ pluginId: 'one', enabled: true, updatedAt: 1_000 });
    expect(fixture.sqlite.prepare('SELECT consecutive_failures, suspended_until FROM plugin_installations').all())
      .toEqual([{ consecutive_failures: 0, suspended_until: null }]);
  });

  it('設定の保存は、有効状態を上書きせず、設定と更新日時だけを書き換える', async () => {
    const { settingsStore, store, valuesResolver, resolver } = setupSettings();
    await store.store(change('one', false, 1_000));

    await settingsStore.store(changeSettings(true, { greeting: 'hi' }, 5_000));

    expect((await resolver.resolve(one)).val).toEqual({ pluginId: 'one', enabled: false, updatedAt: 5_000 });
    expect((await valuesResolver.resolve(one)).val).toEqual({ greeting: 'hi' });
  });

  it('有効状態の保存は、保存済みの設定を消さない', async () => {
    const { settingsStore, store, valuesResolver } = setupSettings();
    await settingsStore.store(changeSettings(true, { greeting: 'hi' }, 1_000));

    await store.store(change('one', false, 5_000));

    expect((await valuesResolver.resolve(one)).val).toEqual({ greeting: 'hi' });
  });

  it('一覧は plugin_id の順に、全部の行の設定を返す', async () => {
    const { settingsStore, valuesListResolver } = setupSettings();
    await settingsStore.store(
      PluginInstallation.changeSettings(
        { pluginId: PluginId.orThrow('two'), enabled: true, settings: { b: 2 } },
        Instant.orThrow(1_000),
      ),
      changeSettings(true, { a: 1 }, 2_000),
    );

    expect((await valuesListResolver.resolve()).val).toEqual([
      { pluginId: 'one', settings: { a: 1 } },
      { pluginId: 'two', settings: { b: 2 } },
    ]);
  });

  it('保存のたびに、設定の変更のドメインイベントを残す', async () => {
    const { fixture, settingsStore } = setupSettings();

    await settingsStore.store(changeSettings(true, { greeting: 'hi' }, 1_000));

    expect(fixture.sqlite.prepare('SELECT eventName, eventPayload FROM domain_events').all()).toEqual([
      {
        eventName: 'pluginInstallation.settingsChanged',
        eventPayload: JSON.stringify({ pluginId: 'one', settings: { greeting: 'hi' }, updatedAt: 1_000 }),
      },
    ]);
  });
});
