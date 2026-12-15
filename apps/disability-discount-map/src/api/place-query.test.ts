import { describe, expect, it } from 'vitest';

import { PlaceIndex } from './place-index.ts';
import { findPlace, type PlaceQuery, PlaceQuerySchema, rawQueryFromSearchParams, searchPlaces } from './place-query.ts';
import { RESPONSE } from './test-fixtures.ts';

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
