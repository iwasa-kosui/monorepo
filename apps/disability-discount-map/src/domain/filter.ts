import type { Discount } from './discount.ts';
import type { GenreId } from './genre.ts';
import { Place } from './place.ts';

export type PlaceFilter = Readonly<{
  genres: ReadonlySet<GenreId>;
  keyword: string;
  freeOnly: boolean;
  /** 情報の出どころ。空なら絞らない */
  origins: ReadonlySet<Discount['origin']>;
  bounds: Readonly<{ south: number; west: number; north: number; east: number }> | undefined;
}>;

const normalize = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export const matchesFilter = (place: Place, filter: PlaceFilter): boolean => {
  if (filter.genres.size > 0 && !filter.genres.has(place.genre)) return false;
  if (filter.freeOnly && !Place.isFree(place)) return false;
  if (filter.origins.size > 0 && !place.discounts.some((d) => filter.origins.has(d.origin))) return false;
  const keyword = normalize(filter.keyword);
  if (keyword !== '') {
    const haystack = normalize([place.name, place.address ?? '', place.area ?? ''].join(' '));
    if (!haystack.includes(keyword)) return false;
  }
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

export const sortPlaces = (
  places: readonly Place[],
  origin: Readonly<{ lat: number; lon: number }> | undefined,
): Place[] =>
  [...places].sort((a, b) =>
    origin
      ? Place.distanceKm(origin, a) - Place.distanceKm(origin, b)
      : Number(b.hasName) - Number(a.hasName) || a.name.localeCompare(b.name, 'ja')
  );
