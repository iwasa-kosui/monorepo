import { describe, expect, it } from 'vitest';

import { PlaceIndex } from './place-index.ts';
import { findPlace, type PlaceQuery, PlaceQuerySchema, rawQueryFromSearchParams, searchPlaces } from './place-query.ts';
import { place, RESPONSE } from './test-fixtures.ts';

const index = PlaceIndex.build(RESPONSE);
const query = (raw: Record<string, unknown>): PlaceQuery => PlaceQuerySchema.parse(raw);
const ids = (raw: Record<string, unknown>) => searchPlaces(index, query(raw)).hits.map((h) => h.row.id);

describe('PlaceQuerySchema', () => {
  it('既定は 10 件、チェーンも含める', () => {
    expect(query({})).toMatchObject({ limit: 10, offset: 0, include_chains: true });
  });

  it('lat と lon は一緒に、radius_km は位置と一緒に指定する', () => {
    expect(PlaceQuerySchema.safeParse({ lat: 35 }).success).toBe(false);
    expect(PlaceQuerySchema.safeParse({ radius_km: 3 }).success).toBe(false);
    expect(PlaceQuerySchema.safeParse({ lat: 35, lon: 139, radius_km: 3 }).success).toBe(true);
  });

  it('知らないジャンル・都道府県・多すぎる件数は通さない', () => {
    expect(PlaceQuerySchema.safeParse({ genre: ['nope'] }).success).toBe(false);
    expect(PlaceQuerySchema.safeParse({ prefecture: '東京' }).success).toBe(false);
    expect(PlaceQuerySchema.safeParse({ limit: 51 }).success).toBe(false);
  });
});

describe('rawQueryFromSearchParams', () => {
  it('カンマ区切りと繰り返しの一覧、数値、near、真偽値を読む', () => {
    const raw = rawQueryFromSearchParams(
      new URLSearchParams(
        'q=上野&genre=museum,garden&genre=culture&conditions=free&near=35.7,139.7&radius_km=2&limit=5&include_chains=false',
      ),
    );
    expect(query(raw)).toEqual({
      q: '上野',
      genre: ['museum', 'garden', 'culture'],
      conditions: ['free'],
      lat: 35.7,
      lon: 139.7,
      radius_km: 2,
      limit: 5,
      offset: 0,
      include_chains: false,
    });
  });

  it('数でない値は数のまま確かめに回し、誤りにする', () => {
    expect(PlaceQuerySchema.safeParse(rawQueryFromSearchParams(new URLSearchParams('limit=abc'))).success).toBe(false);
    expect(PlaceQuerySchema.safeParse(rawQueryFromSearchParams(new URLSearchParams('include_chains=yes'))).success)
      .toBe(false);
  });
});

describe('searchPlaces', () => {
  it('キーワードは名前・地名・種類・条件に当たり、名前に当たるほど先に出る', () => {
    expect(ids({ q: '上野' })).toEqual(['rule/ueno', 'rule/karaoke']);
    expect(ids({ q: 'えいが' })).toEqual(['rule/cinema']);
    expect(ids({ q: '大阪 水族館' })).toEqual(['rule/aquarium']);
  });

  it('ジャンル・種類・都道府県・条件で絞る', () => {
    expect(ids({ genre: ['museum', 'culture'] }).toSorted()).toEqual(['rule/cinema', 'rule/ueno']);
    expect(ids({ category: ['aquarium'] })).toEqual(['rule/aquarium']);
    expect(ids({ prefecture: '大阪府' })).toEqual(['rule/aquarium']);
    expect(ids({ conditions: ['free', 'assistantFree'] }).toSorted()).toEqual(['rule/karaoke', 'rule/ueno']);
    expect(ids({ conditions: ['openToAll'] })).not.toContain('rule/aquarium');
  });

  it('チェーンの店を外せる', () => {
    expect(ids({ q: '上野', include_chains: false })).toEqual(['rule/ueno']);
  });

  it('位置を指定すると近い順に並べ、距離を付け、半径で絞る', () => {
    const result = searchPlaces(index, query({ lat: 35.6812, lon: 139.7671, radius_km: 50 }));
    expect(result.hits.map((h) => h.row.id)).toEqual(['rule/karaoke', 'rule/ueno', 'rule/cinema']);
    expect(result.hits[0]?.distanceKm).toBeGreaterThan(3);
    expect(result.hits[0]?.distanceKm).toBeLessThan(4);
  });

  it('位置とキーワードを一緒に指定しても、名前の当たり方より距離を優先する', () => {
    const kunitachi = PlaceIndex.build({
      ...RESPONSE,
      places: [
        place('art', '国立新美術館', '東京都港区 六本木七丁目', {}, 35.6653, 139.7263),
        place('far', '国立の博物館', '東京都国立市 谷保', {}, 35.685, 139.446),
        place('near', '駅前の店', '東京都国立市 東一丁目', {}, 35.6985, 139.4478),
      ],
    });
    const raw = { q: '国立', prefecture: '東京都', lat: 35.699, lon: 139.4463 };
    const { hits } = searchPlaces(kunitachi, query(raw));
    expect(hits.map((h) => h.row.id)).toEqual(['rule/near', 'rule/far', 'rule/art']);
    const distances = hits.map((h) => h.distanceKm ?? NaN);
    expect(distances).toEqual(distances.toSorted((a, b) => a - b));
    // 位置が無ければ、名前に当たるほうを先に出す
    expect(ids({ q: '上野' })[0]).toBe('rule/ueno');
  });

  it('同じ距離なら、キーワードに当たりのよい順に並べる', () => {
    const same = PlaceIndex.build({
      ...RESPONSE,
      places: [
        place('area', '美術館', '東京都台東区 上野公園', {}, 35.71, 139.77),
        place('name', '上野の館', '東京都台東区 上野公園', {}, 35.71, 139.77),
      ],
    });
    const { hits } = searchPlaces(same, query({ q: '上野', lat: 35.7, lon: 139.7 }));
    expect(hits.map((h) => h.row.id)).toEqual(['rule/name', 'rule/area']);
  });

  it('上野で探すと、台東区の上野公園の施設が、世田谷区の上野毛の施設より先に出る', () => {
    const ueno = PlaceIndex.build({
      ...RESPONSE,
      places: [
        place('gotoh', '五島美術館', '東京都世田谷区 上野毛三丁目', {}, 35.6125, 139.6355),
        place('western', '国立西洋美術館', '東京都台東区 上野公園', {}, 35.7154, 139.7758),
      ],
    });
    expect(searchPlaces(ueno, query({ q: '上野' })).hits.map((h) => h.row.id)).toEqual(['rule/western', 'rule/gotoh']);
  });

  it('全体の件数を返し、offset と limit で切り出す', () => {
    const result = searchPlaces(index, query({ limit: 1, offset: 1 }));
    expect(result.total).toBe(4);
    expect(result.hits).toHaveLength(1);
  });

  it('id で 1 件を引く', () => {
    expect(findPlace(index, 'rule/ueno')?.name).toBe('上野の森美術館');
    expect(findPlace(index, 'rule/none')).toBeUndefined();
  });
});
