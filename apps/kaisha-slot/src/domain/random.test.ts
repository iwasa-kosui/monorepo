import { describe, expect, it } from 'vitest';

import { pickRandom } from './random.ts';

describe('pickRandom', () => {
  const items = ['a', 'b', 'c'] as const;

  it('乱数に応じた要素を返す', () => {
    expect(pickRandom(items, () => 0)).toBe('a');
    expect(pickRandom(items, () => 0.5)).toBe('b');
    expect(pickRandom(items, () => 0.999)).toBe('c');
  });

  it('乱数が範囲外でも先頭の要素を返す', () => {
    expect(pickRandom(items, () => 1)).toBe('a');
    expect(pickRandom(items, () => -1)).toBe('a');
  });
});
