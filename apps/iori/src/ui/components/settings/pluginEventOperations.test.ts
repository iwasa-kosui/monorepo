import { describe, expect, it } from 'vitest';

import { describeSkipReason, formatDelay } from './pluginEventOperations.ts';

describe('formatDelay', () => {
  it.each([
    [0, '0秒'],
    [59_999, '59秒'],
    [60_000, '1分'],
    [3_599_999, '59分'],
    [3_600_000, '1時間'],
    [5_400_000, '1時間30分'],
    [86_400_000, '1日'],
    [90_000_000, '1日1時間'],
  ])('%d ミリ秒を、上位の単位に切り上げず %s と表示する', (delayMs, expected) => {
    expect(formatDelay(delayMs)).toBe(expected);
  });
});

describe('describeSkipReason', () => {
  it('未知の理由は、受け取った文字列のまま返す', () => {
    expect(describeSkipReason('somethingNew')).toBe('somethingNew');
  });
});
