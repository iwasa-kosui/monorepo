import { z } from 'zod';

import { Category } from '../domain/category.ts';
import { CONDITION_IDS } from '../domain/condition.ts';
import { Genre } from '../domain/genre.ts';
import { distanceKm } from '../domain/geo.ts';
import { PREFECTURES } from '../domain/prefecture.ts';
import { scoreIndex, tokenize } from '../domain/search.ts';
import { PlaceIndex, type PlaceIndexRow } from './place-index.ts';

export const MAX_LIMIT = 50;
export const DEFAULT_LIMIT = 10;

/**
 * LLM 向けの検索の条件。REST（/api/v1/places）と MCP（search_places）で同じものを使う。
 * describe の文面は、OpenAPI と MCP のツールの説明にそのまま出る。
 */
export const PlaceQuerySchema = z
  .object({
    q: z
      .string()
      .max(100)
      .optional()
      .describe(
        'キーワード。空白で区切った語すべてに当たる場所を返す。施設名・地名（「上野」「京都市」）・種類（「水族館」「映画」）・条件（「無料」「ミライロ」）に当たる。駅や現在地の周辺を探すときは、駅名を入れず lat・lon と radius_km を使う',
      ),
    lat: z.number().min(-90).max(90).optional().describe(
      '中心の緯度（WGS84）。lon と一緒に指定すると、q があっても近い順に並べる',
    ),
    lon: z.number().min(-180).max(180).optional().describe('中心の経度（WGS84）'),
    radius_km: z
      .number()
      .positive()
      .max(200)
      .optional()
      .describe('lat・lon からこの距離（km）以内の場所だけにする'),
    genre: z.array(Genre.schema).optional().describe('ジャンル（いずれかに当たる場所）'),
    category: z.array(Category.schema).optional().describe('ジャンルより細かい種類（いずれかに当たる場所）'),
    prefecture: z.enum(PREFECTURES).optional().describe('都道府県（「東京都」「北海道」のように正式な名前）'),
    conditions: z
      .array(z.enum(CONDITION_IDS))
      .optional()
      .describe(
        'すべて満たす場所だけにする。free: 本人無料、assistantFree: 介助者も無料、mirairo: ミライロID可、certificate: 受給者証・難病も可、openToAll: 住民以外も対象',
      ),
    include_chains: z
      .boolean()
      .default(true)
      .describe('全国・地域のチェーンの店（カラオケ・映画館・レンタカーなど）を含めるか'),
    limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT).describe(`返す件数（最大 ${MAX_LIMIT}）`),
    offset: z.number().int().min(0).default(0).describe('先頭から飛ばす件数（続きを取るとき）'),
  })
  .superRefine((q, ctx) => {
    if ((q.lat === undefined) !== (q.lon === undefined)) {
      ctx.addIssue({ code: 'custom', message: 'lat と lon は一緒に指定してください', path: ['lat'] });
    }
    if (q.radius_km !== undefined && q.lat === undefined) {
      ctx.addIssue({ code: 'custom', message: 'radius_km には lat と lon が要ります', path: ['radius_km'] });
    }
  });
export type PlaceQuery = z.infer<typeof PlaceQuerySchema>;

const LIST_KEYS = ['genre', 'category', 'conditions'] as const;
const NUMBER_KEYS = ['lat', 'lon', 'radius_km', 'limit', 'offset'] as const;

/**
 * URL の検索パラメーターを、検索の条件の形にする（まだ確かめない）。
 * 一覧は「museum,garden」のようにカンマで区切るか、同じ名前を繰り返す。
 * 位置は near=35.68,139.76 とも書ける
 */
export const rawQueryFromSearchParams = (params: URLSearchParams): Record<string, unknown> => {
  const raw: Record<string, unknown> = {};
  const q = params.get('q');
  if (q !== null && q.trim() !== '') raw['q'] = q;
  const prefecture = params.get('prefecture');
  if (prefecture !== null && prefecture !== '') raw['prefecture'] = prefecture;
  for (const key of LIST_KEYS) {
    const values = params.getAll(key).flatMap((v) => v.split(',')).map((v) => v.trim()).filter((v) => v !== '');
    if (values.length > 0) raw[key] = values;
  }
  const near = params.get('near');
  if (near !== null) {
    const [lat, lon] = near.split(',');
    raw['lat'] = Number(lat);
    raw['lon'] = Number(lon);
  }
  for (const key of NUMBER_KEYS) {
    const v = params.get(key);
    if (v !== null && v !== '') raw[key] = Number(v);
  }
  const chains = params.get('include_chains');
  if (chains !== null) raw['include_chains'] = chains === 'true' ? true : chains === 'false' ? false : chains;
  return raw;
};

export type QueryHit = Readonly<{ row: PlaceIndexRow; distanceKm: number | undefined }>;
export type QueryResult = Readonly<{ total: number; hits: readonly QueryHit[] }>;

/**
 * 条件に当たる場所を探す。中心の位置があれば近い順（同じ距離なら当たりのよい順）。
 * 無ければキーワードに当たりのよい順、次に名前の順
 */
export const searchPlaces = (index: PlaceIndex, query: PlaceQuery): QueryResult => {
  const tokens = tokenize(query.q ?? '');
  const origin = query.lat !== undefined && query.lon !== undefined ? { lat: query.lat, lon: query.lon } : undefined;
  const genres = new Set(query.genre ?? []);
  const categories = new Set(query.category ?? []);
  const conditions = query.conditions ?? [];
  const scored: { row: PlaceIndexRow; score: number; distanceKm: number | undefined }[] = [];
  for (const row of index.places) {
    if (!query.include_chains && row.chain === true) continue;
    if (genres.size > 0 && !genres.has(row.genre)) continue;
    if (categories.size > 0 && (row.category === undefined || !categories.has(row.category))) continue;
    if (query.prefecture !== undefined && row.prefecture !== query.prefecture) continue;
    if (!conditions.every((c) => row.conditions.includes(c))) continue;
    const d = origin === undefined ? undefined : distanceKm(origin, row);
    if (d !== undefined && query.radius_km !== undefined && d > query.radius_km) continue;
    const score = tokens.length === 0 ? 1 : scoreIndex(PlaceIndex.searchIndexOf(index, row), tokens);
    if (score === 0) continue;
    scored.push({ row, score, distanceKm: d });
  }
  scored.sort((a, b) =>
    (a.distanceKm ?? 0) - (b.distanceKm ?? 0)
    || b.score - a.score
    || a.row.name.localeCompare(b.row.name, 'ja')
  );
  return {
    total: scored.length,
    hits: scored.slice(query.offset, query.offset + query.limit).map(({ row, distanceKm }) => ({ row, distanceKm })),
  };
};

export const findPlace = (index: PlaceIndex, id: string): PlaceIndexRow | undefined =>
  index.places.find((p) => p.id === id);
