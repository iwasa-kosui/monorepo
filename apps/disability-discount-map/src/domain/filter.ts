import { Category, type CategoryId } from './category.ts';
import { Condition, type ConditionId } from './condition.ts';
import type { GenreId } from './genre.ts';
import { Place } from './place.ts';
import { Prefecture } from './prefecture.ts';
import { searchScore, tokenize } from './search.ts';

export type PlaceFilter = Readonly<{
  genres: ReadonlySet<GenreId>;
  /** ジャンルより細かい種類。空なら絞らない */
  categories: ReadonlySet<CategoryId>;
  keyword: string;
  /** すべて満たす場所だけにする */
  conditions: ReadonlySet<ConditionId>;
  /** 都道府県。undefined なら絞らない */
  prefecture: Prefecture | undefined;
  /** チェーンの店を外すか */
  hideChains: boolean;
  /** 駐車場・駐輪場を外すか */
  hideParking: boolean;
  bounds: Readonly<{ south: number; west: number; north: number; east: number }> | undefined;
}>;

export const matchesFilter = (place: Place, filter: PlaceFilter): boolean => {
  if (filter.genres.size > 0 && !filter.genres.has(place.genre)) return false;
  if (filter.categories.size > 0) {
    const category = Category.of(place);
    if (category === undefined || !filter.categories.has(category)) return false;
  }
  if (filter.hideChains && place.chain === true) return false;
  if (filter.hideParking && place.genre === 'parking') return false;
  for (const id of filter.conditions) {
    if (!Condition.matches(place, id)) return false;
  }
  if (filter.prefecture !== undefined && Place.prefecture(place) !== filter.prefecture) return false;
  if (searchScore(place, tokenize(filter.keyword)) === 0) return false;
  const b = filter.bounds;
  if (b && !(place.lat >= b.south && place.lat <= b.north && place.lon >= b.west && place.lon <= b.east)) {
    return false;
  }
  return true;
};

export const countByGenre = (places: readonly Place[]): Map<GenreId, number> => {
  const counts = new Map<GenreId, number>();
  for (const p of places) counts.set(p.genre, (counts.get(p.genre) ?? 0) + 1);
  return counts;
};

export const countByPrefecture = (places: readonly Place[]): Map<Prefecture, number> => {
  const counts = new Map<Prefecture, number>();
  for (const p of places) {
    const pref = Place.prefecture(p);
    if (pref !== undefined) counts.set(pref, (counts.get(pref) ?? 0) + 1);
  }
  return counts;
};

export const countByCategory = (places: readonly Place[]): Map<CategoryId, number> => {
  const counts = new Map<CategoryId, number>();
  for (const p of places) {
    const c = Category.of(p);
    if (c !== undefined) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return counts;
};

/**
 * 並べる順番。キーワードがあれば、よく当たる順。次に現在地から近い順。どちらも無ければ名前の順
 */
export const sortPlaces = (
  places: readonly Place[],
  origin: Readonly<{ lat: number; lon: number }> | undefined,
  keyword = '',
): Place[] => {
  const tokens = tokenize(keyword);
  const score = new Map(tokens.length === 0 ? [] : places.map((p) => [p, searchScore(p, tokens)] as const));
  return [...places].sort((a, b) =>
    (score.get(b) ?? 0) - (score.get(a) ?? 0)
    || (origin
      ? Place.distanceKm(origin, a) - Place.distanceKm(origin, b)
      : Number(b.hasName) - Number(a.hasName) || a.name.localeCompare(b.name, 'ja'))
  );
};
