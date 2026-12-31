import { describe, expect, it } from 'vitest';

import { daysBetween, formatMonthDay, monthTicks, positionOf, spanOf } from './periodChart';

const range = { from: '2026-10-26', to: '2026-12-31' };

describe('daysBetween', () => {
  it('月と年をまたいで日数を返す', () => {
    expect(daysBetween('2026-10-30', '2026-11-06')).toBe(7);
    expect(daysBetween('2026-10-30', '2026-12-19')).toBe(50);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });

  it('同じ日は 0 にする', () => {
    expect(daysBetween('2026-11-03', '2026-11-03')).toBe(0);
  });

  it('逆転した期間はエラーにする', () => {
    expect(() => daysBetween('2026-11-04', '2026-11-03')).toThrow('逆転');
  });

  it('形式が違う日付と、存在しない日付はエラーにする', () => {
    expect(() => daysBetween('2026/11/03', '2026-11-04')).toThrow('不正');
    expect(() => daysBetween('2026-11-03', '2026-11-31')).toThrow('不正');
  });
});

describe('positionOf', () => {
  it('範囲の両端を 0 と 100 にする', () => {
    expect(positionOf('2026-10-26', range)).toBe(0);
    expect(positionOf('2026-12-31', range)).toBe(100);
  });

  it('日数の比で位置を返す', () => {
    expect(positionOf('2026-11-28', range)).toBe(50);
  });

  it('範囲外の日付はエラーにする', () => {
    expect(() => positionOf('2026-10-25', range)).toThrow('範囲外');
    expect(() => positionOf('2027-01-01', range)).toThrow('範囲外');
  });

  it('幅のない範囲はエラーにする', () => {
    expect(() => positionOf('2026-11-01', { from: '2026-11-01', to: '2026-11-01' })).toThrow('範囲外');
  });
});

describe('spanOf', () => {
  it('帯の左端と幅を返す', () => {
    expect(spanOf('2026-10-26', '2026-11-28', range)).toEqual({ left: 0, width: 50 });
  });

  it('逆転した期間はエラーにする', () => {
    expect(() => spanOf('2026-11-28', '2026-10-26', range)).toThrow('逆転');
  });
});

describe('monthTicks', () => {
  it('範囲内の月初を返す', () => {
    expect(monthTicks(range).map((t) => [t.date, t.month])).toEqual([
      ['2026-11-01', 11],
      ['2026-12-01', 12],
    ]);
  });

  it('範囲の端にある月初を含め、年をまたぐ', () => {
    expect(monthTicks({ from: '2026-12-01', to: '2027-01-01' })).toEqual([
      { date: '2026-12-01', month: 12, position: 0 },
      { date: '2027-01-01', month: 1, position: 100 },
    ]);
  });

  it('月初がなければ、空を返す', () => {
    expect(monthTicks({ from: '2026-11-02', to: '2026-11-30' })).toEqual([]);
  });

  it('逆転した範囲はエラーにする', () => {
    expect(() => monthTicks({ from: '2026-12-01', to: '2026-11-01' })).toThrow('逆転');
  });
});

describe('formatMonthDay', () => {
  it('ゼロ埋めをせずに月日を返す', () => {
    expect(formatMonthDay('2026-11-03')).toBe('11/3');
  });
});
