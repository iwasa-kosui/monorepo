import { z } from 'zod';

import { Category } from './category.ts';
import { DiscountSchema } from './discount.ts';
import { Genre } from './genre.ts';
import { type Place, PlaceSchema } from './place.ts';
import { Rule } from './rule.ts';

/**
 * 台帳の施設（src/data/facilities.ts）。割引のある 1 つの施設で、どのルールが当たるかを ID で持つ。
 * 割引の中身はルールから作るので、ルールを直せば施設の割引も変わる。
 *
 * 2026-12 に OpenStreetMap から移した（id は移す前の OSM の要素の id のまま）。
 * チェーンの店は Overture Maps から毎日取るので、ここには Overture に無い店だけを置く。
 */
export const FacilitySchema = z.object({
  id: PlaceSchema.shape.id,
  name: z.string().min(1),
  /** 名前が分からず、種類から仮の名前を付けたものは false */
  hasName: z.boolean().optional(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  genre: Genre.schema,
  category: Category.schema.optional(),
  /** 当たるルールの id */
  rules: z.array(z.string().min(1)).default([]),
  /** OSM のタグにあった料金（ルールに無い割引）。移したときのまま */
  osmDiscounts: z.array(DiscountSchema).optional(),
  regularCharge: z.string().optional(),
  website: z.string().optional(),
  openingHours: z.string().optional(),
  wheelchair: z.string().optional(),
  address: z.string().optional(),
  /** Wikidata の項目（例: Q913808）。写真を探すのに使う */
  wikidata: z.string().regex(/^Q\d+$/).optional(),
});
export type Facility = z.input<typeof FacilitySchema>;

export const Facility = {
  schema: FacilitySchema,
  /**
   * 台帳の施設を地図の場所にする。当たるルールが無くなり、割引も無くなった施設は出さない
   */
  toPlaces: (facilities: readonly Facility[], rules: readonly Rule[]): Place[] => {
    const byId = new Map(rules.map((r) => [r.id, r]));
    return facilities.flatMap((raw) => {
      const f = FacilitySchema.parse(raw);
      const matched = f.rules.flatMap((id) => {
        const r = byId.get(id);
        return r === undefined ? [] : [r];
      });
      const discounts = [...(f.osmDiscounts ?? []), ...matched.flatMap(Rule.toDiscounts)];
      if (discounts.length === 0) return [];
      const place = PlaceSchema.safeParse({
        id: f.id,
        name: f.name,
        hasName: f.hasName ?? true,
        lat: f.lat,
        lon: f.lon,
        genre: f.genre,
        category: f.category,
        chain: matched.some(Rule.isChain) ? true : undefined,
        discounts,
        regularCharge: f.regularCharge,
        website: f.website,
        openingHours: f.openingHours,
        wheelchair: f.wheelchair,
        address: f.address,
      });
      return place.success ? [place.data] : [];
    });
  },
} as const;
