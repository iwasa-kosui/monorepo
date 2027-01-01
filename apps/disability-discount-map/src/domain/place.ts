import { z } from 'zod';

import { completeAddress } from './address.ts';
import { Category } from './category.ts';
import { DiscountSchema } from './discount.ts';
import { Genre } from './genre.ts';
import { distanceKm } from './geo.ts';
import { Photo } from './photo.ts';
import { Prefecture } from './prefecture.ts';
import { Route } from './route.ts';
import { Rule, RULE_LOCATION_RADIUS_KM } from './rule.ts';

const PlaceIdSym = Symbol('PlaceId');
const PlaceIdSchema = z
  .string()
  .regex(
    /^(?:(?:node|way|relation)\/\d+|overture\/[0-9a-f-]{36}|(?:rule|facility)\/[a-z0-9-]+)$/,
  )
  .brand(PlaceIdSym);
export type PlaceId = z.infer<typeof PlaceIdSchema>;

export const PlaceSchema = z.object({
  id: PlaceIdSchema,
  name: z.string().min(1),
  hasName: z.boolean(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  genre: Genre.schema,
  /** ジャンルより細かい種類。見分けられなければ無い */
  category: Category.schema.optional(),
  /** 全国・地域のチェーンの店なら true（店が多いので、地図では最初は出さない） */
  chain: z.boolean().optional(),
  /** 少なくとも 1 件の割引情報を持つ */
  discounts: z.array(DiscountSchema).min(1),
  regularCharge: z.string().optional(),
  website: z.string().optional(),
  /** 電話番号（Overture Maps から） */
  phone: z.string().optional(),
  openingHours: z.string().optional(),
  wheelchair: z.string().optional(),
  address: z.string().optional(),
  /** 「都道府県市区町村 町名」（例: 東京都立川市 泉町）。住所タグが無くても地名で探せるように、座標から求めておく */
  area: z.string().optional(),
  /** Wikimedia Commons の写真（src/data/place-photos.ts） */
  photo: Photo.schema.optional(),
  /** バスの路線の形（src/data/place-routes.ts）。あれば、地図に点ではなく線で描く */
  route: Route.schema.optional(),
});
export type Place = z.infer<typeof PlaceSchema>;

export const Place = {
  schema: PlaceSchema,
  /**
   * location のあるルールのうち、台帳の施設に当たらなかったものを、その位置の場所にする。
   * 台帳に施設が無くても、ルールに位置を書けば地図に出せる。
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
        category: rule.category
          ?? Category.classify({ tags: {}, name, genre: rule.genre })
          ?? Category.classify({ tags: {}, name: rule.title, genre: rule.genre }),
        discounts: Rule.toDiscounts(rule),
      })];
    }),
  /**
   * 座標から求めた地域（src/data/place-areas.ts）を付ける。
   * その場所の地域がまだ無ければ、当たったルールの位置（rule/<ルールの id>）の地域を使う。
   * ルールの位置に出していた場所が、あとから台帳の施設に当たるようになっても地域が消えないようにするため
   */
  withAreas: (
    places: readonly Place[],
    areas: Readonly<Record<string, string>>,
    rules: readonly Rule[] = [],
  ): Place[] => {
    const located = rules.filter((r) => r.location !== undefined && areas[`rule/${r.id}`] !== undefined);
    return places.map((p) => {
      const area = areas[p.id]
        ?? located.flatMap((r) =>
          r.location !== undefined
            && distanceKm(r.location, p) <= RULE_LOCATION_RADIUS_KM
            && p.discounts.some((d) => d.origin === 'rule' && d.source === r.title)
            ? [areas[`rule/${r.id}`]]
            : []
        )[0];
      return area === undefined ? p : { ...p, area };
    });
  },
  /** 都道府県や市区町村の抜けた住所に、地域の分を足す */
  withFullAddresses: (places: readonly Place[]): Place[] =>
    places.map((p) =>
      p.address === undefined || p.area === undefined ? p : { ...p, address: completeAddress(p.address, p.area) }
    ),
  /** あらかじめ集めた写真（src/data/place-photos.ts）を付ける */
  withPhotos: (places: readonly Place[], photos: Readonly<Record<string, Photo>>): Place[] =>
    places.map((p) => {
      const photo = photos[p.id];
      return photo === undefined ? p : { ...p, photo };
    }),
  /** あらかじめ集めた路線の形（src/data/place-routes.ts）を付け、位置を路線の上に移す */
  withRoutes: (places: readonly Place[], routes: Readonly<Record<string, Route>>): Place[] =>
    places.map((p) => {
      const route = routes[p.id];
      if (route === undefined) return p;
      const [lat, lon] = Route.nearest(route, p);
      return { ...p, lat, lon, route };
    }),
  /** 都道府県。地域も住所も分からなければ undefined */
  prefecture: (place: Place): Prefecture | undefined => Prefecture.of(place.area) ?? Prefecture.of(place.address),
  /** 一覧に出す地域（都道府県と市区町村。町名は長くなるので出さない） */
  areaLabel: (area: string): string => area.split(' ')[0] ?? area,
  isFree: (place: Place): boolean => place.discounts.some((d) => d.target === 'disabled' && d.free),
  /** 2 点間の距離（km） */
  distanceKm,
} as const;

/** API が返すデータ */
export const PlacesResponseSchema = z.object({
  fetchedAt: z.string(),
  /** データの出どころと使用許諾（配ったデータを使う人のため） */
  attribution: z.string().optional(),
  places: z.array(PlaceSchema),
});
export type PlacesResponse = z.infer<typeof PlacesResponseSchema>;

/** places.json に書く出典。Overture の places は CDLA Permissive 2.0 などで、許諾の文面を示して配る */
export const PLACES_ATTRIBUTION = [
  '© OpenStreetMap contributors (ODbL 1.0, https://www.openstreetmap.org/copyright)',
  'Overture Maps Foundation (CDLA Permissive 2.0 https://cdla.dev/permissive-2-0/ ほか。提供元ごとの許諾: https://docs.overturemaps.org/attribution/#places)',
].join(' / ');
