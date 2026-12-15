import { Category } from '../domain/category.ts';
import { Condition } from '../domain/condition.ts';
import type { Discount } from '../domain/discount.ts';
import { Genre } from '../domain/genre.ts';
import { Prefecture, PREFECTURES } from '../domain/prefecture.ts';
import { SITE_URL } from '../seo/url.ts';
import { PlaceIndex, type PlaceIndexRow } from './place-index.ts';
import type { QueryResult } from './place-query.ts';
import type { ApiDiscount, ApiFilters, ApiPlace, ApiSearchResponse } from './schema.ts';

/** LLM が利用者に伝えるときに添えてほしい注意 */
export const API_NOTICE =
  '料金や制度は変わることがあります。利用者には、出かける前に source_url の公式ページで確かめるよう伝えてください。';

/** 地図でその場所を開く URL（画面の共有と同じ形） */
export const mapUrl = (id: string): string => {
  const url = new URL('/', SITE_URL);
  url.searchParams.set('place', id);
  return url.href;
};

const round = (n: number, digits: number): number => Math.round(n * 10 ** digits) / 10 ** digits;

const toApiDiscount = (d: Discount): ApiDiscount => ({
  target: d.target,
  target_label: d.target === 'disabled' ? '本人' : '介助者',
  free: d.free,
  price: d.label,
  note: d.note ?? null,
  residents_only: d.residentsOnly === true,
  // OSM のタグ（charge:disabled=… など）は人に見せる出典ではないので出さない
  source: d.origin === 'rule' ? d.source : null,
  source_url: d.sourceUrl ?? null,
  origin: d.origin,
});

export const toApiPlace = (index: PlaceIndex, row: PlaceIndexRow, distanceKm?: number): ApiPlace => ({
  id: row.id,
  name: row.name,
  genre: row.genre,
  genre_label: Genre.info(row.genre).label,
  category: row.category ?? null,
  category_label: row.category === undefined ? null : Category.info(row.category).label,
  prefecture: row.prefecture ?? null,
  area: row.area ?? null,
  address: row.address ?? null,
  lat: round(row.lat, 6),
  lon: round(row.lon, 6),
  ...(distanceKm === undefined ? {} : { distance_km: round(distanceKm, 2) }),
  chain: row.chain === true,
  conditions: [...row.conditions],
  condition_labels: row.conditions.map((c) => Condition.info(c).label),
  discounts: PlaceIndex.discountsOf(index, row).map(toApiDiscount),
  regular_charge: row.regularCharge ?? null,
  website: row.website ?? null,
  phone: row.phone ?? null,
  opening_hours: row.openingHours ?? null,
  wheelchair: row.wheelchair ?? null,
  map_url: mapUrl(row.id),
});

export const toApiSearchResponse = (index: PlaceIndex, result: QueryResult, offset: number): ApiSearchResponse => ({
  total: result.total,
  offset,
  count: result.hits.length,
  places: result.hits.map((h) => toApiPlace(index, h.row, h.distanceKm)),
  fetched_at: index.fetchedAt,
  notice: API_NOTICE,
  attribution: index.attribution ?? null,
});

/** 絞り込みに使える値の一覧。LLM がジャンルや種類の id を選べるように */
export const vocabulary = (index: PlaceIndex | undefined): ApiFilters => {
  const count = <K extends string>(key: (row: PlaceIndexRow) => readonly K[]) => {
    const counts = new Map<K, number>();
    for (const row of index?.places ?? []) for (const k of key(row)) counts.set(k, (counts.get(k) ?? 0) + 1);
    return (k: K): number => counts.get(k) ?? 0;
  };
  const genres = count((r) => [r.genre]);
  const categories = count((r) => (r.category === undefined ? [] : [r.category]));
  const conditions = count((r) => r.conditions);
  const prefectures = count((r) => (r.prefecture === undefined ? [] : [r.prefecture]));
  return {
    genres: Genre.all().map((g) => ({ id: g.id, label: g.label, count: genres(g.id) })),
    categories: Category.all().map((c) => ({ id: c.id, label: c.label, genre: c.genre, count: categories(c.id) })),
    conditions: Condition.all().map((c) => ({
      id: c.id,
      label: c.label,
      description: c.description,
      count: conditions(c.id),
    })),
    prefectures: PREFECTURES.map((p) => ({ name: p, count: prefectures(p) })),
    total: index?.places.length ?? 0,
    fetched_at: index?.fetchedAt ?? null,
  };
};

/**
 * 人に見せる場所。住所に都道府県から書いてあれば住所を、そうでなければ座標から求めた地域（都道府県・市区町村・町名）を出す
 */
export const locationOf = (p: Pick<ApiPlace, 'address' | 'area' | 'prefecture'>): string | null =>
  p.address !== null && Prefecture.of(p.address) !== undefined ? p.address : (p.area ?? p.address ?? p.prefecture);

const md = (s: string): string => s.replace(/([\\`*_[\]<>|])/g, '\\$1').replace(/\s+/g, ' ');

const discountLine = (d: ApiDiscount): string =>
  [
    `- ${d.target_label}: ${md(d.price)}`,
    d.residents_only ? '（住民限定）' : '',
    d.note === null ? '' : ` — ${md(d.note)}`,
    d.source_url === null ? '' : ` [出典](${d.source_url})`,
  ].join('');

/** 場所 1 件を Markdown にする。LLM の文脈に入れやすいよう、JSON より短くする */
export const placeMarkdown = (p: ApiPlace): string =>
  [
    `### ${md(p.name)}`,
    '',
    `- id: \`${p.id}\``,
    `- 種類: ${p.category_label ?? p.genre_label}${p.chain ? '（チェーン店）' : ''}`,
    ...(locationOf(p) === null ? [] : [`- 場所: ${md(locationOf(p)!)}`]),
    ...(p.distance_km === undefined ? [] : [`- 距離: ${p.distance_km} km`]),
    ...(p.condition_labels.length > 0 ? [`- 条件: ${p.condition_labels.join('、')}`] : []),
    ...p.discounts.map(discountLine),
    ...(p.regular_charge === null ? [] : [`- 通常料金: ${md(p.regular_charge)}`]),
    ...(p.opening_hours === null ? [] : [`- 営業時間: ${md(p.opening_hours)}`]),
    ...(p.website === null ? [] : [`- 公式サイト: ${p.website}`]),
    ...(p.phone === null ? [] : [`- 電話: ${md(p.phone)}`]),
    `- 地図: ${p.map_url}`,
  ].join('\n');

export const searchMarkdown = (r: ApiSearchResponse): string => {
  const head = r.total === 0
    ? '条件に当たる場所はありませんでした。キーワードを短くするか、絞り込みを減らしてください。'
    : `${r.total} 件のうち ${r.offset + 1}〜${r.offset + r.count} 件目`;
  const more = r.offset + r.count < r.total ? `\n\n続きは offset=${r.offset + r.count} で取れます。` : '';
  return [`${head}${more}`, ...r.places.map(placeMarkdown), `> ${API_NOTICE}`].join('\n\n') + '\n';
};
