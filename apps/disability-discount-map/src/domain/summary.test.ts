import { describe, expect, it } from 'vitest';

import type { Discount } from './discount.ts';
import type { Place } from './place.ts';
import { priceBadge } from './summary.ts';

const place = (discounts: Discount[]): Place =>
  ({ id: 'x', name: 'x', lat: 0, lon: 0, genre: 'museum', tags: {}, discounts }) as unknown as Place;

const disabled = (label: string, free = false): Discount =>
  ({ target: 'disabled', free, label, origin: 'rule' }) as Discount;

describe('priceBadge', () => {
  it('無料なら「無料」', () => {
    expect(priceBadge(place([disabled('無料', true)]))).toEqual({ text: '無料', free: true });
  });
  it('料金は最初の区切りまで', () => {
    expect(priceBadge(place([disabled('150円 / 100円')]))).toEqual({ text: '150円', free: false });
    expect(priceBadge(place([disabled('半額（平日のみ）')]))).toEqual({ text: '半額', free: false });
  });
  it('長すぎる表記は「割引」にまとめる', () => {
    expect(priceBadge(place([disabled('通常料金から2割引き')]))).toEqual({ text: '割引', free: false });
  });
  it('本人は通常料金で介助者が無料なら「付添無料」', () => {
    const assistantFree = { target: 'assistant', free: true, label: '1名無料', origin: 'rule' } as Discount;
    expect(priceBadge(place([disabled('通常料金'), assistantFree]))).toEqual({ text: '付添無料', free: false });
    expect(priceBadge(place([disabled('通常料金')]))).toBeUndefined();
  });
  it('本人の情報が無ければ出さない', () => {
    expect(priceBadge(place([]))).toBeUndefined();
  });
});
