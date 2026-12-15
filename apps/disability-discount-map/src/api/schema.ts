import { z } from 'zod';

/**
 * LLM 向けの API が返す形。OpenAPI の定義と MCP の outputSchema はここから作る。
 * キーは snake_case にする（多くの LLM のツール呼び出しの慣例に合わせる）。
 */

export const ApiDiscountSchema = z.object({
  target: z.enum(['disabled', 'assistant']).describe('disabled: 手帳を持つ本人、assistant: 介助者（付き添い）'),
  target_label: z.string().describe('「本人」か「介助者」'),
  free: z.boolean().describe('無料か'),
  price: z.string().describe('料金の表記（例: 「無料」「500円」「半額」）'),
  note: z.string().nullable().describe('条件や補足（対象の手帳・等級・人数・確認した日など）'),
  residents_only: z.boolean().describe('その自治体に住む人だけが対象か'),
  source: z.string().nullable().describe('根拠にした制度の名前'),
  source_url: z.string().nullable().describe('根拠の公式ページ。利用者にはここで確かめるよう伝える'),
  origin: z
    .enum(['rule', 'osm'])
    .describe('rule: 公式ページで確かめた制度、osm: OpenStreetMap から台帳に移した料金（出典の URL が無いことがある）'),
});
export type ApiDiscount = z.infer<typeof ApiDiscountSchema>;

export const ApiPlaceSchema = z.object({
  id: z.string().describe('場所の id。get_place や /api/v1/places/{id} に渡す'),
  name: z.string(),
  genre: z.string().describe('ジャンルの id'),
  genre_label: z.string(),
  category: z.string().nullable().describe('種類の id'),
  category_label: z.string().nullable(),
  prefecture: z.string().nullable(),
  area: z.string().nullable().describe('市区町村と町名（例: 東京都台東区 上野公園）'),
  address: z.string().nullable(),
  lat: z.number(),
  lon: z.number(),
  distance_km: z.number().optional().describe('検索で lat・lon を指定したときの距離'),
  chain: z.boolean().describe('全国・地域のチェーンの店か'),
  conditions: z.array(z.string()).describe('満たす条件の id'),
  condition_labels: z.array(z.string()),
  discounts: z.array(ApiDiscountSchema),
  regular_charge: z.string().nullable().describe('通常の料金'),
  website: z.string().nullable(),
  phone: z.string().nullable(),
  opening_hours: z.string().nullable().describe('OpenStreetMap の opening_hours の書式'),
  wheelchair: z.string().nullable().describe('車いすで使えるか（OpenStreetMap の wheelchair の値）'),
  map_url: z.string().describe('地図でこの場所を開く URL'),
});
export type ApiPlace = z.infer<typeof ApiPlaceSchema>;

export const ApiSearchResponseSchema = z.object({
  total: z.number().int().describe('条件に当たった件数'),
  offset: z.number().int(),
  count: z.number().int().describe('places の件数'),
  places: z.array(ApiPlaceSchema),
  fetched_at: z.string().describe('データを作った日時'),
  notice: z.string().describe('利用者に伝えてほしい注意'),
  attribution: z.string().nullable().describe('データの出典と使用許諾'),
});
export type ApiSearchResponse = z.infer<typeof ApiSearchResponseSchema>;

export const ApiFiltersSchema = z.object({
  genres: z.array(z.object({ id: z.string(), label: z.string(), count: z.number().int() })),
  categories: z.array(z.object({ id: z.string(), label: z.string(), genre: z.string(), count: z.number().int() })),
  conditions: z.array(
    z.object({ id: z.string(), label: z.string(), description: z.string(), count: z.number().int() }),
  ),
  prefectures: z.array(z.object({ name: z.string(), count: z.number().int() })),
  total: z.number().int(),
  fetched_at: z.string().nullable(),
});
export type ApiFilters = z.infer<typeof ApiFiltersSchema>;

export const ApiErrorSchema = z.object({
  error: z.string(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
