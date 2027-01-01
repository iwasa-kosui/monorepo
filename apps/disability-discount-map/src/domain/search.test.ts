import { describe, expect, it } from 'vitest';

import { Condition } from './condition.ts';
import { matchesFilter, sortPlaces } from './filter.ts';
import { Place } from './place.ts';
import { Rule } from './rule.ts';
import { normalizeText, searchScore, suggest, tokenize } from './search.ts';

const rule = (over: Record<string, unknown>) =>
  Rule.schema.parse({
    id: 'r',
    title: 'テストの割引',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳またはミライロIDの提示',
    sourceUrl: 'https://example.com/',
    checkedAt: '2026-12-06',
    match: { names: [], brands: [], osmFilter: null },
    ...over,
  });

const place = (id: string, name: string, area: string, r: Rule, lat = 35.7, lon = 139.7): Place => {
  const [p] = Place.withAreas(
    Place.fromRuleLocations([{ ...r, id, match: { ...r.match, names: [name] }, location: { lat, lon } }], []),
    { [`rule/${id}`]: area },
  );
  return p!;
};

const ueno = place('ueno', '上野の森美術館', '東京都台東区 上野公園', rule({}), 35.71, 139.77);
const cinema = place(
  'cinema',
  '立川シネマ',
  '東京都立川市 曙町',
  rule({ genre: 'culture', disabled: '1000円', assistant: null, conditions: '障害者手帳の提示' }),
  35.7,
  139.41,
);
const pool = place(
  'pool',
  '上野市民プール',
  '三重県伊賀市 上野丸之内',
  rule({ genre: 'sports', disabled: '半額', assistant: null, conditions: '市内在住の方', eligibility: 'residents' }),
  34.77,
  136.13,
);
const all = [ueno, cinema, pool];

describe('normalizeText / tokenize', () => {
  it('全角半角・大文字小文字・ひらがなカタカナを区別しない', () => {
    expect(normalizeText('ＴＯＨＯ しねまず')).toBe(normalizeText('tohoシネマズ'));
  });
  it('空白（全角も）で語に分ける', () => {
    expect(tokenize(' 上野　無料 ')).toEqual(['上野', '無料']);
  });
});

describe('searchScore', () => {
  it('名前に当たるほど高い（完全一致 > 前方一致 > 部分一致 > 地名 > 種類）', () => {
    expect(searchScore(cinema, tokenize('立川シネマ'))).toBe(100);
    expect(searchScore(cinema, tokenize('立川'))).toBe(80);
    expect(searchScore(cinema, tokenize('シネマ'))).toBe(60);
    expect(searchScore(cinema, tokenize('曙町'))).toBe(50);
    expect(searchScore(cinema, tokenize('映画館'))).toBe(20);
  });
  it.each([
    // 市区町村・町名がそのまま同じ
    ['東京都国立市 北一丁目', '国立', 50],
    ['東京都国立市 北一丁目', '東京都国立市', 50],
    ['神奈川県横浜市栄区 桂町', '横浜', 50],
    ['神奈川県横浜市栄区 桂町', '栄区', 50],
    ['東京都台東区 上野三丁目', '上野', 50],
    ['東京都台東区 上野三丁目', '台東区上野', 50],
    // 町名の先頭
    ['東京都台東区 上野公園', '上野', 40],
    ['東京都台東区 上野公園', '台東区上野', 40],
    ['東京都中央区 日本橋室町二丁目', '日本橋', 40],
    ['神奈川県川崎市幸区 大宮町', '大宮', 40],
    // 別の土地の名前の途中
    ['東京都世田谷区 上野毛三丁目', '上野', 30],
    ['東京都台東区 浅草橋一丁目', '浅草', 30],
    ['東京都中野区 東中野五丁目', '東中', 30],
    ['東京都港区 芝公園四丁目', '京都', 30],
    ['京都府京都市東山区 茶屋町', '京都', 50],
    ['東京都港区 芝公園四丁目', '上野', 0],
  ])('地名は、市区町村と町名に分けて当てる: %s を「%s」で探すと %i', (area, token, expected) => {
    expect(searchScore(place('x', 'ある館', area, rule({})), tokenize(token))).toBe(expected);
  });
  it('すべての語に当たらなければ 0', () => {
    expect(searchScore(ueno, tokenize('上野 美術館'))).toBeGreaterThan(0);
    expect(searchScore(ueno, tokenize('上野 プール'))).toBe(0);
  });
  it('種類の読みや別の言い方、条件の言葉でも当たる', () => {
    expect(searchScore(cinema, tokenize('えいが'))).toBeGreaterThan(0);
    expect(searchScore(ueno, tokenize('上野 無料'))).toBeGreaterThan(0);
    expect(searchScore(cinema, tokenize('立川 無料'))).toBe(0);
    expect(searchScore(ueno, tokenize('ミライロ'))).toBeGreaterThan(0);
    expect(searchScore(cinema, tokenize('ミライロ'))).toBe(0);
  });
});

describe('matchesFilter', () => {
  const base = {
    genres: new Set<never>(),
    categories: new Set<never>(),
    keyword: '',
    conditions: new Set<never>(),
    prefecture: undefined,
    hideChains: false,
    hideParking: false,
    bounds: undefined,
  };
  it('種類で絞る', () => {
    expect(all.filter((p) => matchesFilter(p, { ...base, categories: new Set(['cinema'] as const) }))).toEqual([
      cinema,
    ]);
  });
  it('条件はすべて満たす場所だけにする', () => {
    expect(all.filter((p) => matchesFilter(p, { ...base, conditions: new Set(['free'] as const) }))).toEqual([ueno]);
    expect(
      all.filter((p) =>
        matchesFilter(p, { ...base, conditions: new Set(['free', 'assistantFree', 'mirairo'] as const) })
      ),
    ).toEqual([ueno]);
    expect(all.filter((p) => matchesFilter(p, { ...base, conditions: new Set(['openToAll'] as const) }))).toEqual([
      ueno,
      cinema,
    ]);
  });
});

describe('Condition', () => {
  it('住民だけが対象の割引しかない場所を見分ける', () => {
    expect(Condition.residentsOnly(pool)).toBe(true);
    expect(Condition.residentsOnly(ueno)).toBe(false);
  });
  it('受給者証や難病が対象外と書かれていたら、対象に数えない', () => {
    const ok = place('a', 'A館', '東京都港区', rule({ conditions: '障害者手帳・指定難病受給者証の提示' }));
    const ng = place('b', 'B館', '東京都港区', rule({ conditions: '障害者手帳の提示。受給者証は対象外' }));
    expect(Condition.matches(ok, 'certificate')).toBe(true);
    expect(Condition.matches(ng, 'certificate')).toBe(false);
  });
  it.each([
    ['障害者手帳の提示（ミライロID可、コピー不可）', true],
    ['障害者手帳・被爆者健康手帳の提示（ミライロID可。被爆者健康手帳はミライロIDの対象外）', true],
    ['障害者手帳の提示（ミライロIDは不可）', false],
    ['障害者手帳の原本を提示。ミライロIDは使えません', false],
    ['障害者手帳の提示', false],
  ])('ミライロIDが使えるかを、打ち消しも見て決める: %s', (conditions, expected) => {
    expect(Condition.matches(place('m', 'M館', '東京都港区', rule({ conditions })), 'mirairo')).toBe(expected);
  });
});

describe('sortPlaces', () => {
  it('キーワードがあれば、名前によく当たる順に並べる', () => {
    expect(sortPlaces([cinema, pool, ueno], undefined, '上野').map((p) => p.name)).toEqual([
      '上野の森美術館',
      '上野市民プール',
      '立川シネマ',
    ]);
  });
});

describe('suggest', () => {
  it('入力が空なら候補を出さない', () => {
    expect(suggest(all, '  ')).toEqual([]);
  });
  it('種類の候補を、当たる場所の数と一緒に出す', () => {
    expect(suggest(all, 'えいが')).toEqual([{ kind: 'category', category: 'cinema', label: '映画館', count: 1 }]);
  });
  it('1 件も無い種類は候補に出さない', () => {
    expect(suggest(all, '水族館')).toEqual([]);
  });
  it('地域は、都道府県と市区町村を、その場所が収まる範囲と一緒に出す', () => {
    const tokyo = suggest(all, '東京').find((s) => s.kind === 'area' && s.label === '東京都');
    expect(tokyo).toEqual({
      kind: 'area',
      label: '東京都',
      count: 2,
      bounds: { south: 35.7, west: 139.41, north: 35.71, east: 139.77 },
      prefecture: '東京都',
    });
    // 都道府県名を除いた市区町村の名前でも当たる
    expect(suggest(all, '立川').filter((s) => s.kind === 'area').map((s) => s.label)).toEqual(['東京都立川市']);
  });
  it('施設は、名前に当たるものだけを、よく当たる順に出す', () => {
    const places = suggest(all, '上野').flatMap((s) => (s.kind === 'place' ? [s.place.name] : []));
    expect(places).toEqual(['上野の森美術館', '上野市民プール']);
  });
});
