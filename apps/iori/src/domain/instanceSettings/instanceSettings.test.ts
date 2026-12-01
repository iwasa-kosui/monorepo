import { describe, expect, it } from 'vitest';

import { Instant } from '../instant/instant.ts';
import { InstanceSettings, InstanceTimeZone } from './instanceSettings.ts';

const valid = {
  siteName: 'My Site',
  siteDescription: 'A site for tests',
  aboutText: 'About this site',
  timeZone: 'Asia/Tokyo',
  locale: 'ja',
  botPersona: '物の見方について:\n- うのみにしない。',
} as const;

describe('InstanceSettings の検証', () => {
  it('サイト名の前後の空白を除く', () => {
    const parsed = InstanceSettings.parse({ ...valid, siteName: '  My Site  ' });

    expect(parsed.ok && parsed.val.siteName).toBe('My Site');
  });

  it.each([
    ['空のサイト名', { siteName: '' }],
    ['空白だけのサイト名', { siteName: '   ' }],
    ['101 文字のサイト名', { siteName: 'a'.repeat(101) }],
    ['501 文字の説明', { siteDescription: 'a'.repeat(501) }],
    ['10001 文字の About 本文', { aboutText: 'a'.repeat(10001) }],
    ['10001 文字の bot の人格文', { botPersona: 'a'.repeat(10001) }],
    ['IANA の名前ではないタイムゾーン', { timeZone: 'Tokyo/Nowhere' }],
    ['空のタイムゾーン', { timeZone: '' }],
    ['未対応の言語', { locale: 'en' }],
  ])('%s を受け付けない', (_name, overrides) => {
    expect(InstanceSettings.parse({ ...valid, ...overrides }).ok).toBe(false);
  });

  it.each([
    ['100 文字のサイト名', { siteName: 'a'.repeat(100) }],
    ['空の説明', { siteDescription: '' }],
    ['500 文字の説明', { siteDescription: 'a'.repeat(500) }],
    ['空の About 本文', { aboutText: '' }],
    ['10000 文字の About 本文', { aboutText: 'a'.repeat(10000) }],
    ['空の bot の人格文', { botPersona: '' }],
    ['10000 文字の bot の人格文', { botPersona: 'a'.repeat(10000) }],
    ['UTC', { timeZone: 'UTC' }],
  ])('%s を受け付ける', (_name, overrides) => {
    expect(InstanceSettings.parse({ ...valid, ...overrides }).ok).toBe(true);
  });
});

describe('InstanceSettings.createDefault', () => {
  it('サイト名を ORIGIN のホスト名にし、説明と About 本文と bot の人格文を空にし、言語を ja にする', () => {
    expect(InstanceSettings.createDefault('https://iori.example.com:8443/path', undefined)).toEqual({
      siteName: 'iori.example.com',
      siteDescription: '',
      aboutText: '',
      timeZone: 'UTC',
      locale: 'ja',
      botPersona: '',
    });
  });

  it('DEFAULT_TIME_ZONE が IANA の名前なら、それを既定のタイムゾーンにする', () => {
    expect(InstanceSettings.createDefault('https://iori.example.com', 'Asia/Tokyo').timeZone).toBe('Asia/Tokyo');
  });

  it.each([undefined, '', 'Tokyo/Nowhere'])('DEFAULT_TIME_ZONE が %j のとき、UTC にする', (value) => {
    expect(InstanceSettings.createDefault('https://iori.example.com', value).timeZone).toBe('UTC');
  });
});

describe('InstanceTimeZone.isValid', () => {
  it('IANA の名前だけを受け付ける', () => {
    expect(InstanceTimeZone.isValid('America/New_York')).toBe(true);
    expect(InstanceTimeZone.isValid('Not/AZone')).toBe(false);
  });
});

describe('InstanceSettings.save', () => {
  it('固定の集約 ID で、保存後の設定を持つイベントを作る', () => {
    const settings = InstanceSettings.orThrow(valid);

    const event = InstanceSettings.save(settings, Instant.orThrow(1_000));

    expect(event).toMatchObject({
      aggregateId: { id: 1 },
      aggregateName: 'instanceSettings',
      aggregateState: valid,
      eventName: 'instanceSettings.saved',
      occurredAt: 1_000,
    });
  });
});
