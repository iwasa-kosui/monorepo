import { afterEach, describe, expect, it } from 'vitest';

import { InstanceSettings } from '../../../domain/instanceSettings/instanceSettings.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { createD1InstanceSettingsResolver } from '../instanceSettings/instanceSettingsResolver.ts';
import { createD1InstanceSettingsSavedStore } from '../instanceSettings/instanceSettingsSavedStore.ts';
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
    resolver: createD1InstanceSettingsResolver(fixture.db),
    store: createD1InstanceSettingsSavedStore(fixture.db),
  };
};

const settingsOf = (siteName: string) =>
  InstanceSettings.orThrow({
    siteName,
    siteDescription: '説明',
    aboutText: '本文\n2 行目',
    timeZone: 'Asia/Tokyo',
    locale: 'ja',
  });

describe('インスタンス設定の Resolver と Store', () => {
  it('保存していなければ undefined を返す', async () => {
    const { resolver } = setup();

    expect((await resolver.resolve()).val).toBeUndefined();
  });

  it('保存した設定を読み戻す', async () => {
    const { resolver, store } = setup();

    await store.store(InstanceSettings.save(settingsOf('First'), Instant.orThrow(1_000)));

    expect((await resolver.resolve()).val).toEqual(settingsOf('First'));
  });

  it('2 回目の保存は行を増やさず、値と更新日時を上書きする', async () => {
    const { fixture, resolver, store } = setup();

    await store.store(InstanceSettings.save(settingsOf('First'), Instant.orThrow(1_000)));
    await store.store(InstanceSettings.save(settingsOf('Second'), Instant.orThrow(5_000)));

    expect((await resolver.resolve()).val?.siteName).toBe('Second');
    expect(fixture.sqlite.prepare('SELECT id, updated_at FROM instance_settings').all()).toEqual([
      { id: 1, updated_at: 5_000 },
    ]);
  });

  it('保存のたびにドメインイベントを残す', async () => {
    const { fixture, store } = setup();

    await store.store(InstanceSettings.save(settingsOf('First'), Instant.orThrow(1_000)));
    await store.store(InstanceSettings.save(settingsOf('Second'), Instant.orThrow(5_000)));

    expect(
      fixture.sqlite.prepare('SELECT eventName FROM domain_events WHERE aggregateName = ?').all('instanceSettings'),
    ).toEqual([{ eventName: 'instanceSettings.saved' }, { eventName: 'instanceSettings.saved' }]);
  });

  it('実行環境が受け付けない time_zone が保存されていても、UTC の設定を返す', async () => {
    const { fixture, resolver } = setup();
    fixture.sqlite.prepare(
      'INSERT INTO instance_settings(id, site_name, site_description, about_text, time_zone, locale, updated_at) VALUES (1, ?, ?, ?, ?, ?, ?)',
    ).run('Site', '', '', 'Not/AZone', 'ja', 0);

    expect((await resolver.resolve()).val).toEqual({
      siteName: 'Site',
      siteDescription: '',
      aboutText: '',
      timeZone: 'UTC',
      locale: 'ja',
    });
  });

  it('id が 1 以外の行は入れられない', () => {
    const { fixture } = setup();

    expect(() =>
      fixture.sqlite.prepare(
        'INSERT INTO instance_settings(id, site_name, site_description, about_text, time_zone, locale, updated_at) VALUES (2, ?, ?, ?, ?, ?, ?)',
      ).run('x', '', '', 'UTC', 'ja', 0)
    ).toThrow();
  });
});
