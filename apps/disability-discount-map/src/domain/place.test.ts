import { describe, expect, it } from 'vitest';

import { Facility } from './facility.ts';
import { countByGenre, matchesFilter, sortPlaces } from './filter.ts';
import { Place } from './place.ts';
import { Rule } from './rule.ts';

const osmFree = {
  target: 'disabled' as const,
  free: true,
  label: '無料',
  source: 'charge:disabled=0 JPY',
  origin: 'osm' as const,
};

describe('filter', () => {
  const [a, b] = Facility.toPlaces([
    { id: 'way/1', name: '清水寺', lat: 34.9949, lon: 135.785, genre: 'worship', osmDiscounts: [osmFree] },
    {
      id: 'node/2',
      name: '東京の美術館',
      lat: 35.68,
      lon: 139.76,
      genre: 'museum',
      osmDiscounts: [{ ...osmFree, free: false, label: '300円', source: 'charge:disabled=300 JPY' }],
    },
  ], []) as [Place, Place];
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

  it('ジャンルで絞る', () => {
    expect([a, b].filter((p) => matchesFilter(p, { ...base, genres: new Set(['museum'] as const) }))).toEqual([b]);
  });
  it('無料のみで絞る', () => {
    expect([a, b].filter((p) => matchesFilter(p, { ...base, conditions: new Set(['free'] as const) }))).toEqual([a]);
  });
  it('全角・半角を区別せずに名前で絞る', () => {
    expect([a, b].filter((p) => matchesFilter(p, { ...base, keyword: '東京' }))).toEqual([b]);
  });
  it('座標から求めた地域でも絞る（名前に地名が無くても都道府県・市区町村・町名で当たる）', () => {
    const [tachikawa] = Place.withAreas([a], { [a.id]: '東京都立川市 緑町' });
    expect(matchesFilter(tachikawa!, { ...base, keyword: '東京' })).toBe(true);
    expect(matchesFilter(tachikawa!, { ...base, keyword: '緑町' })).toBe(true);
    expect(matchesFilter(a, { ...base, keyword: '立川' })).toBe(false);
  });
  it('一覧には都道府県と市区町村だけを出す', () => {
    expect(Place.areaLabel('東京都立川市 緑町')).toBe('東京都立川市');
    expect(Place.areaLabel('北海道札幌市中央区')).toBe('北海道札幌市中央区');
  });
  it('表示範囲で絞る', () => {
    const bounds = { south: 35, west: 139, north: 36, east: 140 };
    expect([a, b].filter((p) => matchesFilter(p, { ...base, bounds }))).toEqual([b]);
  });
  it('都道府県で絞る（地域が分からない場所は当たらない）', () => {
    const [tachikawa] = Place.withAreas([a], { [a.id]: '東京都立川市 緑町' });
    expect(matchesFilter(tachikawa!, { ...base, prefecture: '東京都' })).toBe(true);
    expect(matchesFilter(tachikawa!, { ...base, prefecture: '京都府' })).toBe(false);
    expect(matchesFilter(a, { ...base, prefecture: '東京都' })).toBe(false);
  });
  it('ジャンルごとに数える', () => {
    expect(Object.fromEntries(countByGenre([a, b]))).toEqual({ worship: 1, museum: 1 });
  });
  it('現在地から近い順に並べる', () => {
    expect(sortPlaces([a, b], { lat: 35.7, lon: 139.7 }).map((p) => p.id)).toEqual([b.id, a.id]);
  });
});

describe('ルールの位置（location）', () => {
  const sword = Rule.schema.parse({
    id: 'test-sword-museum',
    title: 'テスト刀剣博物館',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '',
    sourceUrl: 'https://example.com/',
    checkedAt: '2026-12-06',
    match: { names: ['刀剣博物館'], brands: [], osmFilter: null },
    location: { lat: 35.6988, lon: 139.7937 },
  });
  const build = (lat: number, lon: number): Place[] => {
    const registered = Facility.toPlaces(
      [{ id: 'node/1', name: '刀剣博物館', lat, lon, genre: 'museum', rules: [sword.id] }],
      [sword],
    );
    return [...registered, ...Place.fromRuleLocations([sword], registered)];
  };

  it('近くの台帳の施設にルールが当たっていれば、位置から場所を作らない', () => {
    expect(build(35.6990, 139.7935).map((p) => p.id)).toEqual(['node/1']);
  });
  it('遠くの施設（移転前の点など）に当たっていても、位置から場所を作る', () => {
    const places = build(35.6815, 139.6907);
    expect(places.map((p) => p.id)).toEqual(['node/1', 'rule/test-sword-museum']);
    expect(places[1]).toMatchObject({ name: '刀剣博物館', genre: 'museum', lat: 35.6988, lon: 139.7937 });
  });
  it('台帳に何も無くても位置から場所を作る', () => {
    expect(Place.fromRuleLocations([sword], []).map((p) => p.id)).toEqual(['rule/test-sword-museum']);
  });
});

describe('Place.withFullAddresses', () => {
  it('地域のある場所だけ、住所に抜けている市区町村を足す', () => {
    const base = Place.schema.parse({
      id: 'overture/81f2fe7d-2f66-44b3-bd70-3f4a9f6b00f2',
      name: 'テスト国立駅前店',
      hasName: true,
      lat: 35.6971,
      lon: 139.4483,
      genre: 'transport',
      discounts: [{ target: 'disabled', free: false, label: '10%引き', source: 'テスト', origin: 'rule' }],
      address: '東京都東1-15-30',
    });
    const addresses = Place.withFullAddresses([base, { ...base, area: '東京都国立市 東一丁目' }]).map((p) => p.address);
    expect(addresses).toEqual(['東京都東1-15-30', '東京都国立市東1-15-30']);
  });
});

describe('Place.withAreas', () => {
  it('その場所の地域が無ければ、当たったルールの位置の地域を使う', () => {
    const rule = Rule.schema.parse({
      id: 'test-hall',
      title: 'テスト館',
      genre: 'museum',
      disabled: '無料',
      assistant: null,
      conditions: '',
      sourceUrl: 'https://example.com/',
      checkedAt: '2026-12-06',
      match: { names: ['テスト館'], brands: [], osmFilter: null },
      location: { lat: 35.7, lon: 139.4 },
    });
    const [osm] = Facility.toPlaces(
      [{ id: 'node/9', name: 'テスト館', lat: 35.7001, lon: 139.4001, genre: 'museum', rules: [rule.id] }],
      [rule],
    ) as [Place];
    const areas = { 'rule/test-hall': '東京都立川市 緑町' };
    expect(Place.withAreas([osm], areas, [rule])[0]?.area).toBe('東京都立川市 緑町');
    expect(Place.withAreas([osm], areas)[0]?.area).toBeUndefined();
    expect(Place.prefecture(Place.withAreas([osm], areas, [rule])[0]!)).toBe('東京都');
  });
});
