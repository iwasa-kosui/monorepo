import { describe, expect, it } from 'vitest';

import { beatAt, COMPLETE_BEATS, darkSecondsOf, HIT_BEATS } from './timing.ts';

describe('beatAt', () => {
  it('音が鳴った瞬間がいちばん強く、時間がたつと弱まる', () => {
    expect(beatAt(HIT_BEATS, 0)).toBe(1);
    expect(beatAt(HIT_BEATS, 0.05)).toBeLessThan(1);
    expect(beatAt(HIT_BEATS, 0.05)).toBeGreaterThan(beatAt(HIT_BEATS, 0.08));
  });

  it('鳴る前は 0', () => {
    expect(beatAt(HIT_BEATS, -0.1)).toBe(0);
  });

  it('全社コンプリートは拍が多い', () => {
    expect(COMPLETE_BEATS.length).toBeGreaterThan(HIT_BEATS.length);
  });
});

describe('darkSecondsOf', () => {
  it('全社コンプリートは、ふつうの当たりより長く暗い', () => {
    expect(darkSecondsOf(true)).toBeGreaterThan(darkSecondsOf(false));
  });
});
