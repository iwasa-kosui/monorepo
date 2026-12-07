import { describe, expect, it } from 'vitest';

import { countByGenre, matchesFilter, sortPlaces } from './filter.ts';
import { Place } from './place.ts';
import { Rule } from './rule.ts';

const kiyomizu = {
  type: 'way',
  id: 1,
  center: { lat: 34.9949, lon: 135.785 },
  tags: {
    name: '清水寺',
    amenity: 'place_of_worship',
    tourism: 'attraction',
    charge: '500 JPY',
    'charge:disabled': '0 JPY',
    website: 'www.example.com',
  },
};

describe('Place.fromOverpassElement', () => {
  it('割引のある要素を Place にする', () => {
    const place = Place.fromOverpassElement(kiyomizu);
    expect(place).toMatchObject({
      id: 'way/1',
      name: '清水寺',
      hasName: true,
      genre: 'worship',
      regularCharge: '500円',
      website: 'https://www.example.com/',
    });
    expect(place && Place.isFree(place)).toBe(true);
  });
  it('割引のない要素は除く', () => {
    expect(Place.fromOverpassElement({ ...kiyomizu, tags: { name: 'x', tourism: 'museum' } })).toBeUndefined();
  });
  it('座標のない要素は除く', () => {
    expect(Place.fromOverpassElement({ ...kiyomizu, center: undefined })).toBeUndefined();
  });
  it('名前がなければジャンル名で補う', () => {
    const place = Place.fromOverpassElement({
      type: 'node',
      id: 2,
      lat: 35,
      lon: 139,
      tags: { amenity: 'parking', 'fee:disabled': 'no' },
    });
    expect(place).toMatchObject({ name: '駐車場（名称未登録）', hasName: false });
  });
  it('javascript: のような URL は捨てる', () => {
    const place = Place.fromOverpassElement({
      ...kiyomizu,
      tags: { ...kiyomizu.tags, website: 'javascript:alert(1)' },
    });
    expect(place?.website).toBeUndefined();
  });
  it('レスポンス全体から割引のある要素だけを取り出す', () => {
    expect(Place.fromOverpassResponse({ elements: [kiyomizu, { type: 'node', id: 3, tags: {} }] })).toHaveLength(1);
  });
});

describe('filter', () => {
  const a = Place.fromOverpassElement(kiyomizu)!;
  const b = Place.fromOverpassElement({
    type: 'node',
    id: 2,
    lat: 35.68,
    lon: 139.76,
    tags: { name: '東京の美術館', tourism: 'museum', 'charge:disabled': '300 JPY' },
  })!;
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
  const el = (id: number, lat: number, lon: number) => ({
    type: 'node',
    id,
    lat,
    lon,
    tags: { name: '刀剣博物館', tourism: 'museum' },
  });

  it('近くの OSM の要素に当たれば、位置から場所を作らない', () => {
    const places = Place.fromOverpassResponse({ elements: [el(1, 35.6990, 139.7935)] }, [sword]);
    expect(places.map((p) => p.id)).toEqual(['node/1']);
  });
  it('遠くの同じ名前の要素（移転前の点など）には当てず、位置から場所を作る', () => {
    const places = Place.fromOverpassResponse({ elements: [el(2, 35.6815, 139.6907)] }, [sword]);
    expect(places.map((p) => p.id)).toEqual(['rule/test-sword-museum']);
    expect(places[0]).toMatchObject({ name: '刀剣博物館', genre: 'museum', lat: 35.6988, lon: 139.7937 });
    expect(places[0] && Place.osmUrl(places[0])).toBeUndefined();
  });
  it('OSM に何も無くても位置から場所を作る', () => {
    const places = Place.fromOverpassResponse({ elements: [] }, [sword]);
    expect(places.map((p) => p.id)).toEqual(['rule/test-sword-museum']);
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
    const osm = Place.fromOverpassElement(
      { type: 'node', id: 9, lat: 35.7001, lon: 139.4001, tags: { name: 'テスト館', tourism: 'museum' } },
      [rule],
    )!;
    const areas = { 'rule/test-hall': '東京都立川市 緑町' };
    expect(Place.withAreas([osm], areas, [rule])[0]?.area).toBe('東京都立川市 緑町');
    expect(Place.withAreas([osm], areas)[0]?.area).toBeUndefined();
    expect(Place.prefecture(Place.withAreas([osm], areas, [rule])[0]!)).toBe('東京都');
  });
});
