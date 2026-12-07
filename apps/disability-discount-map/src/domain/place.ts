import { z } from 'zod';

import { type Discount, DiscountSchema, extractDiscounts, formatCharge } from './discount.ts';
import { Genre } from './genre.ts';
import { distanceKm } from './geo.ts';
import { Rule, RULE_LOCATION_RADIUS_KM } from './rule.ts';

const PlaceIdSym = Symbol('PlaceId');
const PlaceIdSchema = z
  .string()
  .regex(/^(?:(?:node|way|relation)\/\d+|submission\/[0-9a-f-]{36}|rule\/[a-z0-9-]+)$/)
  .brand(PlaceIdSym);
export type PlaceId = z.infer<typeof PlaceIdSchema>;

export const PlaceSchema = z.object({
  id: PlaceIdSchema,
  name: z.string().min(1),
  hasName: z.boolean(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  genre: Genre.schema,
  /** 少なくとも 1 件の割引情報を持つ */
  discounts: z.array(DiscountSchema).min(1),
  regularCharge: z.string().optional(),
  website: z.string().optional(),
  openingHours: z.string().optional(),
  wheelchair: z.string().optional(),
  address: z.string().optional(),
  /** 「都道府県市区町村 町名」（例: 東京都立川市 泉町）。住所タグが無くても地名で探せるように、座標から求めておく */
  area: z.string().optional(),
});
export type Place = z.infer<typeof PlaceSchema>;

/** Overpass API の `out tags center;` の要素 */
export const OverpassElementSchema = z.object({
  type: z.enum(['node', 'way', 'relation']),
  id: z.number().int(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  tags: z.record(z.string(), z.string()).default({}),
});
export type OverpassElement = z.infer<typeof OverpassElementSchema>;

export const OverpassResponseSchema = z.object({
  elements: z.array(z.unknown()),
});

const pickName = (tags: Readonly<Record<string, string>>): string | undefined =>
  tags['name:ja'] ?? tags['name'] ?? tags['official_name'] ?? tags['brand:ja'] ?? tags['brand'] ?? tags['operator'];

const pickAddress = (tags: Readonly<Record<string, string>>): string | undefined => {
  if (tags['addr:full']) return tags['addr:full'];
  const parts = [
    tags['addr:province'],
    tags['addr:city'],
    tags['addr:quarter'],
    tags['addr:neighbourhood'],
    tags['addr:block_number'],
    tags['addr:street'],
    tags['addr:housenumber'],
  ].filter((p): p is string => p !== undefined && p !== '');
  return parts.length > 0 ? parts.join(' ') : undefined;
};

const normalizeWebsite = (url: string | undefined): string | undefined => {
  if (url === undefined) return undefined;
  const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    const parsed = new URL(withScheme);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
};

export const Place = {
  schema: PlaceSchema,
  /**
   * Overpass の要素を Place にする。座標がない、または割引情報がない要素は undefined を返す。
   */
  fromOverpassElement: (raw: unknown, rules: readonly Rule[] = []): Place | undefined => {
    const parsed = OverpassElementSchema.safeParse(raw);
    if (!parsed.success) return undefined;
    const el = parsed.data;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat === undefined || lon === undefined) return undefined;

    // 範囲に韓国の一部が入るので、ハングルだけの名前の場所は除く
    const rawName = el.tags['name'] ?? '';
    if (/[\uac00-\ud7af]/.test(rawName) && !/[\u3040-\u30ff]/.test(rawName) && el.tags['name:ja'] === undefined) {
      return undefined;
    }
    const matchedRules = rules.filter((r) => Rule.matchesAt(r, el.tags, { lat, lon }));
    const discounts = [...extractDiscounts(el.tags), ...matchedRules.flatMap(Rule.toDiscounts)];
    if (discounts.length === 0) return undefined;

    const classified = Genre.classify(el.tags);
    const genre = classified === 'other' && matchedRules[0] ? matchedRules[0].genre : classified;
    const name = pickName(el.tags);
    const charge = el.tags['charge'];

    const result = PlaceSchema.safeParse({
      id: `${el.type}/${el.id}`,
      name: name ?? `${Genre.info(genre).label}（名称未登録）`,
      hasName: name !== undefined,
      lat,
      lon,
      genre,
      discounts,
      regularCharge: charge === undefined ? undefined : formatCharge(charge),
      website: normalizeWebsite(el.tags['website'] ?? el.tags['contact:website'] ?? el.tags['url']),
      openingHours: el.tags['opening_hours'],
      wheelchair: el.tags['wheelchair'],
      address: pickAddress(el.tags),
    });
    return result.success ? result.data : undefined;
  },
  fromOverpassResponse: (raw: unknown, rules: readonly Rule[] = []): Place[] => {
    const parsed = OverpassResponseSchema.safeParse(raw);
    if (!parsed.success) return [];
    const places: Place[] = [];
    for (const el of parsed.data.elements) {
      const place = Place.fromOverpassElement(el, rules);
      if (place) places.push(place);
    }
    const merged = Place.mergeDuplicates(places);
    return [...merged, ...Place.fromRuleLocations(rules, merged)];
  },
  /**
   * location のあるルールのうち、近くの OSM の場所に当たらなかったものを、その位置の場所にする。
   * OSM に施設が無い・施設の種類が違う・名前が違うときでも地図に出すため。
   */
  fromRuleLocations: (rules: readonly Rule[], places: readonly Place[]): Place[] =>
    rules.flatMap((rule) => {
      const loc = rule.location;
      if (loc === undefined) return [];
      const covered = places.some((p) =>
        p.discounts.some((d) => d.origin === 'rule' && d.source === rule.title)
        && distanceKm(loc, p) <= RULE_LOCATION_RADIUS_KM
      );
      if (covered) return [];
      const name = rule.match.names[0] ?? rule.title;
      return [PlaceSchema.parse({
        id: `rule/${rule.id}`,
        name,
        hasName: true,
        lat: loc.lat,
        lon: loc.lon,
        genre: rule.genre,
        discounts: Rule.toDiscounts(rule),
      })];
    }),
  /**
   * 同じ施設が点と面の両方で登録されていることがあるので、名前とジャンルが同じで
   * 近くにあるものを 1 つにまとめる。relation > way > node の順に残す。
   */
  mergeDuplicates: (places: readonly Place[], withinKm = 1): Place[] => {
    const rank = (p: Place) => (p.id.startsWith('relation/') ? 0 : p.id.startsWith('way/') ? 1 : 2);
    const sorted = [...places].sort((a, b) => rank(a) - rank(b));
    const kept: Place[] = [];
    for (const p of sorted) {
      const dup = p.hasName
        ? kept.findIndex((k) =>
          k.hasName && k.name === p.name && k.genre === p.genre && Place.distanceKm(k, p) <= withinKm
        )
        : -1;
      const existing = dup >= 0 ? kept[dup] : undefined;
      if (!existing) {
        kept.push(p);
        continue;
      }
      const seen = new Set(existing.discounts.map((d) => `${d.origin}|${d.target}|${d.source}`));
      kept[dup] = {
        ...existing,
        discounts: [
          ...existing.discounts,
          ...p.discounts.filter((d) => !seen.has(`${d.origin}|${d.target}|${d.source}`)),
        ],
        regularCharge: existing.regularCharge ?? p.regularCharge,
        website: existing.website ?? p.website,
        openingHours: existing.openingHours ?? p.openingHours,
        wheelchair: existing.wheelchair ?? p.wheelchair,
        address: existing.address ?? p.address,
      };
    }
    return kept;
  },
  /** 座標から求めた地域（src/data/place-areas.ts）を付ける */
  withAreas: (places: readonly Place[], areas: Readonly<Record<string, string>>): Place[] =>
    places.map((p) => {
      const area = areas[p.id];
      return area === undefined ? p : { ...p, area };
    }),
  /** 一覧に出す地域（都道府県と市区町村。町名は長くなるので出さない） */
  areaLabel: (area: string): string => area.split(' ')[0] ?? area,
  /** OSM の要素の場所なら「node/123」などを返す。投稿やルールの位置から作った場所は undefined */
  osmId: (place: Place): string | undefined => (/^(node|way|relation)\//.test(place.id) ? place.id : undefined),
  osmUrl: (place: Place): string | undefined => {
    const id = Place.osmId(place);
    return id === undefined ? undefined : `https://www.openstreetmap.org/${id}`;
  },
  origins: (place: Place): ReadonlySet<Discount['origin']> => new Set(place.discounts.map((d) => d.origin)),
  isFree: (place: Place): boolean => place.discounts.some((d) => d.target === 'disabled' && d.free),
  /** 2 点間の距離（km） */
  distanceKm,
} as const;

/** API が返すデータ */
export const PlacesResponseSchema = z.object({
  fetchedAt: z.string(),
  places: z.array(PlaceSchema),
});
export type PlacesResponse = z.infer<typeof PlacesResponseSchema>;
