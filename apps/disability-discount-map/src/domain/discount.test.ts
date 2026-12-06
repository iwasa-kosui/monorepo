import { describe, expect, it } from 'vitest';

import { extractDiscounts, formatCharge, splitConditional } from './discount.ts';

describe('formatCharge', () => {
  it('0 JPY は無料にする', () => {
    expect(formatCharge('0 JPY')).toBe('無料');
  });
  it('JPY を円にし、複数の料金をつなぐ', () => {
    expect(formatCharge('150 JPY;100 JPY')).toBe('150円 / 100円');
  });
  it('ほかの通貨はそのまま残す', () => {
    expect(formatCharge('5 EUR')).toBe('5 EUR');
  });
});

describe('splitConditional', () => {
  it('値と条件の組に分ける', () => {
    expect(splitConditional('no @ (age < 6); 50 JPY @ (disabled)')).toEqual([
      ['no', 'age < 6'],
      ['50 JPY', 'disabled'],
    ]);
  });
  it('条件の括弧の中のセミコロンでは分けない', () => {
    expect(splitConditional('no @ (Mo-Fr; disabled)')).toEqual([['no', 'Mo-Fr; disabled']]);
  });
  it('閉じ括弧の打ち間違いがあっても読む', () => {
    expect(splitConditional('50 JPY @ (disabled)]')).toEqual([['50 JPY', 'disabled']]);
  });
});

describe('extractDiscounts', () => {
  it('charge:disabled=0 JPY は無料', () => {
    expect(extractDiscounts({ 'charge:disabled': '0 JPY' })).toEqual([
      { target: 'disabled', free: true, label: '無料', source: 'charge:disabled=0 JPY', origin: 'osm' },
    ]);
  });
  it('fee:disabled=no は無料', () => {
    expect(extractDiscounts({ 'fee:disabled': 'no' })[0]).toMatchObject({ free: true, label: '無料' });
  });
  it('fee:disabled=yes だけでは割引とみなさない', () => {
    expect(extractDiscounts({ 'fee:disabled': 'yes', charge: '500 JPY' })).toEqual([]);
  });
  it('charge:conditional の障害者料金を拾う', () => {
    expect(
      extractDiscounts({ 'fee:disabled': 'yes', 'charge:conditional': '50 JPY @ (disabled)' }),
    ).toEqual([{
      target: 'disabled',
      free: false,
      label: '50円',
      source: 'charge:conditional=50 JPY @ (disabled)',
      origin: 'osm',
    }]);
  });
  it('fee:conditional の年齢条件は拾わない', () => {
    expect(extractDiscounts({ 'fee:conditional': 'no @ (age < 6)' })).toEqual([]);
  });
  it('介助者の割引も拾う', () => {
    expect(extractDiscounts({ 'charge:disabled': '0 JPY', 'fee:disabled_assistant': 'no' }).map((d) => d.target))
      .toEqual(['disabled', 'assistant']);
  });
  it('discount:disabled=yes は「割引あり」', () => {
    expect(extractDiscounts({ 'discount:disabled': 'yes' })[0]?.label).toBe('割引あり');
  });
});
