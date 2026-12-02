import { describe, expect, it } from 'vitest';

import { UserId } from '../domain/user/userId.ts';
import { BlueskySyncMessage } from './blueskySyncMessage.ts';

const userIdsOf = (count: number): UserId[] =>
  Array.from(
    { length: count },
    (_, index) => UserId.orThrow(`00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`),
  );

describe('BlueskySyncMessage.split', () => {
  it.each([
    [0, []],
    [1, [1]],
    [10, [10]],
    [11, [10, 1]],
    [25, [10, 10, 5]],
  ])('%i 人を、最大 10 人ずつのメッセージに分ける', (count, sizes) => {
    const userIds = userIdsOf(count);

    const messages = BlueskySyncMessage.split(userIds, 1_700_000_000_000);

    expect(messages.map((message) => message.userIds.length)).toEqual(sizes);
    expect(messages.flatMap((message) => message.userIds)).toEqual(userIds);
    for (const message of messages) {
      expect(message).toMatchObject({ type: 'iori-bluesky-sync', scheduledTime: 1_700_000_000_000 });
      expect(BlueskySyncMessage.parse(message).ok).toBe(true);
    }
  });
});

describe('BlueskySyncMessage.parse', () => {
  const valid = { type: 'iori-bluesky-sync', userIds: userIdsOf(2), scheduledTime: 1 };

  it('正しい形を受け入れる', () => {
    expect(BlueskySyncMessage.parse(valid).ok).toBe(true);
  });

  it.each([
    ['userIds が空', { ...valid, userIds: [] }],
    ['userIds が 11 件', { ...valid, userIds: userIdsOf(11) }],
    ['userIds が UUID でない', { ...valid, userIds: ['alice'] }],
    ['scheduledTime が数でない', { ...valid, scheduledTime: '1' }],
    ['type が違う', { ...valid, type: 'iori-smoke' }],
    ['null', null],
  ])('%s は拒否する', (_name, body) => {
    expect(BlueskySyncMessage.parse(body).ok).toBe(false);
  });
});

describe('BlueskySyncMessage.isType', () => {
  it('type だけで判定する', () => {
    expect(BlueskySyncMessage.isType({ type: 'iori-bluesky-sync' })).toBe(true);
    expect(BlueskySyncMessage.isType({ type: 'inbox' })).toBe(false);
    expect(BlueskySyncMessage.isType(null)).toBe(false);
    expect(BlueskySyncMessage.isType('iori-bluesky-sync')).toBe(false);
  });
});
