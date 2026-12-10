import { describe, expect, it } from 'vitest';

import { angleOfSymbol, nextStopAngle, stepOf, symbolIndexAt } from './reel.ts';

describe('symbolIndexAt', () => {
  it.each([11, 12])('絵柄が %i 個のとき、angleOfSymbol の逆になる', (count) => {
    for (let index = 0; index < count; index++) {
      expect(symbolIndexAt(angleOfSymbol(index, count), count)).toBe(index);
      // 何周しても同じ絵柄
      expect(symbolIndexAt(angleOfSymbol(index, count) + Math.PI * 6, count)).toBe(index);
    }
  });
});

describe('nextStopAngle', () => {
  it('いまの角度より先の、絵柄の中央で止まる', () => {
    const count = 12;
    const step = stepOf(count);
    for (const angle of [0, 0.1, 1.234, 7.5, 100.01]) {
      const stop = nextStopAngle(angle, count);
      expect(stop).toBeGreaterThan(angle);
      expect(stop - angle).toBeLessThanOrEqual(step * 1.35 + 1e-9);
      const index = symbolIndexAt(stop, count);
      const offset = (stop - angleOfSymbol(index, count)) / (Math.PI * 2);
      expect(offset).toBeCloseTo(Math.round(offset), 9);
    }
  });
});
