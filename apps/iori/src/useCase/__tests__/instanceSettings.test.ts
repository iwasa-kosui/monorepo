import { RA } from '@iwasa-kosui/result';
import { describe, expect, it } from 'vitest';

import {
  InstanceSettings,
  type InstanceSettingsResolver,
  type InstanceSettingsSaved,
  type InstanceSettingsSavedStore,
} from '../../domain/instanceSettings/instanceSettings.ts';
import { UserId } from '../../domain/user/userId.ts';
import { GetInstanceSettingsUseCase } from '../getInstanceSettings.ts';
import { UpdateInstanceSettingsUseCase } from '../updateInstanceSettings.ts';

const adminId = UserId.generate();
const memberId = UserId.generate();
const isInstanceAdmin = async (userId: UserId | undefined) => userId === adminId;

const settings = InstanceSettings.orThrow({
  siteName: 'My Site',
  siteDescription: '説明',
  aboutText: '本文',
  timeZone: 'Asia/Tokyo',
  locale: 'ja',
  botPersona: '辛口に書く。',
});

const setup = () => {
  const saved: InstanceSettingsSaved[] = [];
  const resolver: InstanceSettingsResolver = {
    resolve: () => RA.ok(saved.at(-1)?.aggregateState),
  };
  const store: InstanceSettingsSavedStore = {
    store: async (...events) => {
      saved.push(...events);
      return RA.ok(undefined);
    },
  };
  return {
    saved,
    get: (defaultTimeZone?: string) =>
      GetInstanceSettingsUseCase.create({
        instanceSettingsResolver: resolver,
        origin: 'https://iori.example.com',
        defaultTimeZone,
      }),
    update: UpdateInstanceSettingsUseCase.create({ isInstanceAdmin, instanceSettingsSavedStore: store }),
  };
};

describe('GetInstanceSettingsUseCase', () => {
  it('保存していなければ、ORIGIN から作った既定値を返す', async () => {
    const t = setup();

    const result = await t.get().run();

    expect(result.val).toEqual({
      siteName: 'iori.example.com',
      siteDescription: '',
      aboutText: '',
      timeZone: 'UTC',
      locale: 'ja',
      botPersona: '',
    });
  });

  it('保存していなければ、DEFAULT_TIME_ZONE を既定のタイムゾーンにする', async () => {
    const t = setup();

    expect((await t.get('Asia/Tokyo').run()).val?.timeZone).toBe('Asia/Tokyo');
  });

  it('保存してあれば、既定値ではなく保存した設定を返す', async () => {
    const t = setup();
    await t.update.run({ userId: adminId, settings });

    expect((await t.get('Asia/Tokyo').run()).val).toEqual(settings);
  });
});

describe('UpdateInstanceSettingsUseCase', () => {
  it('管理者の更新を保存する', async () => {
    const t = setup();

    const result = await t.update.run({ userId: adminId, settings });

    expect(result).toEqual({ ok: true, val: settings });
    expect(t.saved.map((event) => event.aggregateState)).toEqual([settings]);
  });

  it.each([
    ['管理者ではないユーザー', memberId],
    ['ログインしていない利用者', undefined],
  ])('%s の更新は forbidden にして、何も保存しない', async (_name, userId) => {
    const t = setup();

    const result = await t.update.run({ userId, settings });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.err).toEqual({ type: 'InstanceSettingsForbiddenError' });
    expect(t.saved).toEqual([]);
  });
});
