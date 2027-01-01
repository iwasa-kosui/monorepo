import type { CategoryId } from '../domain/category.ts';
import { Category } from '../domain/category.ts';
import { Condition, type ConditionId } from '../domain/condition.ts';
import type { Discount } from '../domain/discount.ts';
import type { GenreId } from '../domain/genre.ts';
import { Place, type PlacesResponse } from '../domain/place.ts';
import type { Prefecture } from '../domain/prefecture.ts';
import {
  areaSearchText,
  discountSearchText,
  kindSearchText,
  normalizeText,
  type SearchIndex,
} from '../domain/search.ts';

/**
 * LLM 向けの API（/api/v1・/mcp）が読む、場所の索引。
 * places.json をそのまま Worker で読むと、大きくて（7MB ほど）解析と検索の正規化に時間がかかる。
 * そこでビルド時に、検索に使う文字列・条件・都道府県を求めておき、チェーンで同じになる割引をまとめておく。
 * 自分でビルド時に作るファイルなので、Worker では形を確かめ直さない。
 */
export type PlaceIndexRow = Readonly<{
  id: string;
  name: string;
  lat: number;
  lon: number;
  genre: GenreId;
  category?: CategoryId | undefined;
  chain?: true | undefined;
  prefecture?: Prefecture | undefined;
  area?: string | undefined;
  address?: string | undefined;
  website?: string | undefined;
  phone?: string | undefined;
  openingHours?: string | undefined;
  regularCharge?: string | undefined;
  wheelchair?: string | undefined;
  /** PlaceIndex.discounts の添字 */
  discounts: readonly number[];
  conditions: readonly ConditionId[];
  /** 名前と地域を検索の形にしたもの。種類・条件・制度の名前の分は、読み込んでから作る（PlaceIndex.searchIndexOf） */
  search: Readonly<{ name: string; area: string }>;
}>;

export type PlaceIndex = Readonly<{
  fetchedAt: string;
  attribution?: string | undefined;
  /** 重なりを除いた割引。チェーンの店は同じ割引を持つので、ここにまとめて添字で指す */
  discounts: readonly Discount[];
  /** discounts と同じ並びの、制度の名前を検索の形にしたもの */
  discountSearch: readonly string[];
  places: readonly PlaceIndexRow[];
}>;

const build = (response: PlacesResponse): PlaceIndex => {
  const keys = new Map<string, number>();
  const discounts: Discount[] = [];
  const ref = (d: Discount): number => {
    const key = JSON.stringify(d);
    const found = keys.get(key);
    if (found !== undefined) return found;
    keys.set(key, discounts.length);
    discounts.push(d);
    return discounts.length - 1;
  };
  const places = response.places.map((p): PlaceIndexRow => ({
    id: p.id,
    name: p.name,
    lat: p.lat,
    lon: p.lon,
    genre: p.genre,
    // 古いデータで種類が入っていなければ、画面と同じく名前から見分ける
    category: Category.of(p),
    chain: p.chain === true ? true : undefined,
    prefecture: Place.prefecture(p),
    area: p.area,
    address: p.address,
    website: p.website,
    phone: p.phone,
    openingHours: p.openingHours,
    regularCharge: p.regularCharge,
    wheelchair: p.wheelchair,
    discounts: p.discounts.map(ref),
    conditions: Condition.of(p),
    search: { name: normalizeText(p.name), area: areaSearchText(p) },
  }));
  return {
    fetchedAt: response.fetchedAt,
    attribution: response.attribution,
    discounts,
    discountSearch: discounts.map(discountSearchText),
    places,
  };
};

const searchCache = new WeakMap<PlaceIndexRow, SearchIndex>();

/** 行の検索の文字列。画面の検索（src/domain/search.ts の searchIndexOf）と同じものになる */
const searchIndexOf = (index: PlaceIndex, row: PlaceIndexRow): SearchIndex => {
  const cached = searchCache.get(row);
  if (cached) return cached;
  const search: SearchIndex = {
    ...row.search,
    region: row.area,
    extra: kindSearchText(row.genre, row.category, row.conditions)
      + row.discounts.map((i) => index.discountSearch[i] ?? '').join(''),
  };
  searchCache.set(row, search);
  return search;
};

export const PlaceIndex = {
  build,
  searchIndexOf,
  /** 行の割引を、添字から中身に戻す */
  discountsOf: (index: PlaceIndex, row: PlaceIndexRow): readonly Discount[] =>
    row.discounts.flatMap((i) => {
      const d = index.discounts[i];
      return d === undefined ? [] : [d];
    }),
} as const;
