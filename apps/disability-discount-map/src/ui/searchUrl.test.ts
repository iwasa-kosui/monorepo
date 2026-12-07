import { describe, expect, it } from 'vitest';

import { searchFromUrl, searchUrl } from './searchUrl.ts';

describe('searchUrl', () => {
  it('条件を検索パラメーターに入れ、ほかのパラメーターは残す', () => {
    const url = searchUrl(
      {
        keyword: ' 上野 ',
        genres: new Set(['museum', 'culture'] as const),
        categories: new Set(['cinema'] as const),
        conditions: new Set(['mirairo', 'free'] as const),
        prefecture: '東京都',
        showChains: true,
        showParking: false,
      },
      'https://example.com/?place=node%2F1',
    );
    expect(url).toBe(
      'https://example.com/?place=node%2F1&q=%E4%B8%8A%E9%87%8E&genre=museum%2Cculture&category=cinema&cond=free%2Cmirairo&pref=%E6%9D%B1%E4%BA%AC%E9%83%BD&show=chain',
    );
  });
  it('条件が無ければパラメーターを消す', () => {
    const empty = {
      keyword: '',
      genres: new Set<never>(),
      categories: new Set<never>(),
      conditions: new Set<never>(),
      prefecture: undefined,
      showChains: false,
      showParking: false,
    };
    expect(searchUrl(empty, 'https://example.com/?q=a&genre=museum&place=rule%2Fa')).toBe(
      'https://example.com/?place=rule%2Fa',
    );
  });
});

describe('searchFromUrl', () => {
  it('URL から条件を読み、知らない値は捨てる', () => {
    const s = searchFromUrl('https://example.com/?q=立川&genre=museum,unknown&category=cinema&cond=free,x&pref=江戸');
    expect(s.keyword).toBe('立川');
    expect([...s.genres]).toEqual(['museum']);
    expect([...s.categories]).toEqual(['cinema']);
    expect([...s.conditions]).toEqual(['free']);
    expect(s.prefecture).toBeUndefined();
    expect([s.showChains, s.showParking]).toEqual([false, false]);
  });
  it('書いた URL を読むと元に戻る', () => {
    const state = {
      keyword: '映画 無料',
      genres: new Set(['leisure'] as const),
      categories: new Set(['zoo', 'aquarium'] as const),
      conditions: new Set(['assistantFree'] as const),
      prefecture: '神奈川県' as const,
      showChains: false,
      showParking: true,
    };
    expect(searchFromUrl(searchUrl(state, 'https://example.com/'))).toEqual(state);
  });
});
