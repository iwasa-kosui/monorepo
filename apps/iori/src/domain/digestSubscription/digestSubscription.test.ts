import { describe, expect, it } from 'vitest';

import { Instant } from '../instant/instant.ts';
import type { UserId } from '../user/userId.ts';
import { DigestSubscription } from './digestSubscription.ts';

const userId = '00000000-0000-4000-8000-000000000001' as UserId;
const at = (hour: number, minute = 0) => Instant.orThrow(Date.UTC(2026, 10, 4, hour, minute));

const subscription = (overrides: Partial<DigestSubscription> = {}): DigestSubscription => ({
  userId,
  enabled: true,
  deliveryHour: 6,
  timeZone: null,
  createdAt: Instant.orThrow(1_000),
  updatedAt: Instant.orThrow(1_000),
  ...overrides,
});

describe('DigestSubscription.save', () => {
  it('配信の時刻とタイムゾーンを省略した最初の保存は、6 時とタイムゾーンなしにする', () => {
    const event = DigestSubscription.save({ userId, enabled: true }, undefined, at(0));

    expect(event.aggregateState).toMatchObject({ deliveryHour: 6, timeZone: null });
    expect(event.eventPayload).toMatchObject({ deliveryHour: 6, timeZone: null });
  });

  it('配信の時刻とタイムゾーンを省略した保存は、前の値を引き継ぐ', () => {
    const previous = subscription({ deliveryHour: 21, timeZone: 'America/New_York' });

    const event = DigestSubscription.save({ userId, enabled: false }, previous, at(0));

    expect(event.aggregateState).toMatchObject({
      enabled: false,
      deliveryHour: 21,
      timeZone: 'America/New_York',
      createdAt: previous.createdAt,
    });
  });

  it('タイムゾーンに null を渡すと、前のタイムゾーンを外してインスタンスに従う状態に戻す', () => {
    const previous = subscription({ timeZone: 'Asia/Tokyo' });

    const event = DigestSubscription.save({ userId, enabled: true, timeZone: null }, previous, at(0));

    expect(event.aggregateState.timeZone).toBeNull();
  });

  it.each([-1, 24, 1.5, Number.NaN])('配信の時刻 %s は受け付けない', (deliveryHour) => {
    expect(() => DigestSubscription.save({ userId, enabled: true, deliveryHour }, undefined, at(0))).toThrow();
  });

  it('IANA のタイムゾーンでない名前は受け付けない', () => {
    expect(() => DigestSubscription.save({ userId, enabled: true, timeZone: 'Mars/Olympus' }, undefined, at(0)))
      .toThrow();
  });
});

describe('DigestSubscription.isDeliveryDue', () => {
  it('Asia/Tokyo では UTC 21:30 が 6 時にあたる', () => {
    const tokyo = subscription({ timeZone: 'Asia/Tokyo', deliveryHour: 6 });

    expect(DigestSubscription.isDeliveryDue(tokyo, at(21, 30), 'UTC')).toBe(true);
    expect(DigestSubscription.isDeliveryDue(tokyo, at(20, 30), 'UTC')).toBe(false);
    expect(DigestSubscription.isDeliveryDue(tokyo, at(22, 30), 'UTC')).toBe(false);
  });

  it('タイムゾーンが null のときは、インスタンスのタイムゾーンで判定する', () => {
    const followsInstance = subscription({ timeZone: null, deliveryHour: 6 });

    expect(DigestSubscription.isDeliveryDue(followsInstance, at(21, 30), 'Asia/Tokyo')).toBe(true);
    expect(DigestSubscription.isDeliveryDue(followsInstance, at(21, 30), 'UTC')).toBe(false);
  });

  it('購読のタイムゾーンは、インスタンスのタイムゾーンより優先する', () => {
    const own = subscription({ timeZone: 'America/New_York', deliveryHour: 16 });

    expect(DigestSubscription.isDeliveryDue(own, at(21, 30), 'Asia/Tokyo')).toBe(true);
  });

  it('無効な購読は、時刻が合っていても false にする', () => {
    const disabled = subscription({ enabled: false, timeZone: 'Asia/Tokyo', deliveryHour: 6 });

    expect(DigestSubscription.isDeliveryDue(disabled, at(21, 30), 'UTC')).toBe(false);
  });

  describe('America/New_York の夏時間の切り替え', () => {
    const newYork = (deliveryHour: number) => subscription({ timeZone: 'America/New_York', deliveryHour });
    const cronTicks = (fromUtc: number, hours: number) =>
      Array.from({ length: hours }, (_, index) => Instant.orThrow(fromUtc + index * 60 * 60 * 1000));
    const dueTicks = (deliveryHour: number, fromUtc: number, hours: number) =>
      cronTicks(fromUtc, hours)
        .filter((tick) => DigestSubscription.isDeliveryDue(newYork(deliveryHour), tick, 'UTC'))
        .map((tick) => new Date(tick).toISOString());

    it('春の切り替え（2026-03-08）の前日は UTC 11:30、当日は UTC 10:30 に 6 時にあたる', () => {
      expect(dueTicks(6, Date.UTC(2026, 2, 7, 0, 30), 24)).toEqual(['2026-03-07T11:30:00.000Z']);
      expect(dueTicks(6, Date.UTC(2026, 2, 8, 0, 30), 24)).toEqual(['2026-03-08T10:30:00.000Z']);
    });

    it('秋の切り替え（2026-11-01）の前日は UTC 10:30、当日は UTC 11:30 に 6 時にあたる', () => {
      expect(dueTicks(6, Date.UTC(2026, 9, 31, 0, 30), 24)).toEqual(['2026-10-31T10:30:00.000Z']);
      expect(dueTicks(6, Date.UTC(2026, 10, 1, 0, 30), 24)).toEqual(['2026-11-01T11:30:00.000Z']);
    });

    it('春の切り替えで飛ぶ 2 時を配信の時刻にすると、その日は UTC のどの時刻でも false になる', () => {
      const localDayStart = Date.UTC(2026, 2, 8, 5, 30);

      expect(dueTicks(2, localDayStart, 24)).toEqual([]);
      expect(dueTicks(2, Date.UTC(2026, 2, 7, 5, 30), 24)).toEqual(['2026-03-07T07:30:00.000Z']);
      expect(dueTicks(2, Date.UTC(2026, 2, 9, 4, 30), 24)).toEqual(['2026-03-09T06:30:00.000Z']);
    });

    it('秋の切り替えで 2 回ある 1 時を配信の時刻にすると、その日は UTC 05:30 と 06:30 の 2 回 true になる', () => {
      expect(dueTicks(1, Date.UTC(2026, 10, 1, 4, 30), 24)).toEqual([
        '2026-11-01T05:30:00.000Z',
        '2026-11-01T06:30:00.000Z',
      ]);
    });
  });
});
