import { describe, expect, it } from 'vitest';

import { declutter, stableHash } from './declutter.ts';

describe('declutter', () => {
  it('近くに大きく出した場所があれば点にし、先に並べた場所を優先する', () => {
    const tiers = declutter(
      [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 120, y: 110 }, { id: 'c', x: 200, y: 100 }],
      48,
    );
    expect([...tiers]).toEqual([['a', 'full'], ['b', 'dot'], ['c', 'full']]);
  });
  it('点にした場所は、ほかの場所を点にしない', () => {
    // b は a に近いので点。c は b には近いが a からは離れているので大きく出す
    const tiers = declutter([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 40, y: 0 }, { id: 'c', x: 80, y: 0 }], 48);
    expect(tiers.get('c')).toBe('full');
  });
  it('マス目の境をまたいで近い場所も見つける', () => {
    const tiers = declutter([{ id: 'a', x: 47, y: 47 }, { id: 'b', x: 49, y: 49 }], 48);
    expect(tiers.get('b')).toBe('dot');
  });
  it('間隔が 0 なら、すべて大きく出す', () => {
    const tiers = declutter([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 0, y: 0 }], 0);
    expect([...tiers.values()]).toEqual(['full', 'full']);
  });
});

describe('stableHash', () => {
  it('同じ文字列なら同じ値、違う文字列ならふつうは違う値', () => {
    expect(stableHash('node/1')).toBe(stableHash('node/1'));
    expect(stableHash('node/1')).not.toBe(stableHash('node/2'));
  });
});
