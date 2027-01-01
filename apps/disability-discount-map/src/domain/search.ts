import { Category, type CategoryId } from './category.ts';
import { Condition, type ConditionId } from './condition.ts';
import type { Discount } from './discount.ts';
import { Genre, type GenreId } from './genre.ts';
import type { Place } from './place.ts';
import { Prefecture } from './prefecture.ts';

/** 全角半角・大文字小文字・ひらがなカタカナ・空白の違いを無視して比べるための形にする */
export const normalizeText = (s: string): string =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/[\s・･]/g, '');

/** 空白で区切った語に分ける。すべての語に当たる場所だけを結果にする */
export const tokenize = (keyword: string): string[] =>
  keyword.normalize('NFKC').split(/\s+/).map(normalizeText).filter((t) => t !== '');

/** 検索で当てる、正規化した文字列。region は正規化する前の地域（Place の area）で、市区町村と町名を分けて当てるのに使う */
export type SearchIndex = Readonly<{ name: string; area: string; extra: string; region?: string | undefined }>;
type Index = SearchIndex;

const kindTextCache = new Map<string, string>();

/**
 * 「上野 無料」「映画 ミライロ」のように、種類や条件の言葉でも探せるようにするための文字列。
 * ジャンル・種類・条件の組み合わせは少ないので、組み合わせごとに覚えておく
 */
export const kindSearchText = (
  genre: GenreId,
  category: CategoryId | undefined,
  conditions: readonly ConditionId[],
): string => {
  const key = `${genre}|${category ?? ''}|${conditions.join(',')}`;
  const cached = kindTextCache.get(key);
  if (cached !== undefined) return cached;
  const info = category === undefined ? undefined : Category.info(category);
  const text = normalizeText(
    [
      Genre.info(genre).label,
      info?.label ?? '',
      ...(info?.keywords ?? []),
      ...conditions.flatMap((id) => [Condition.info(id).label, ...Condition.info(id).keywords]),
    ].join(' '),
  );
  kindTextCache.set(key, text);
  return text;
};

/** 割引の根拠にした制度の名前でも探せるようにする。OSM のタグは探す言葉にしない */
export const discountSearchText = (discount: Pick<Discount, 'origin' | 'source'>): string =>
  discount.origin === 'osm' ? '' : normalizeText(discount.source);

export const areaSearchText = (place: Readonly<{ area?: string | undefined; address?: string | undefined }>): string =>
  normalizeText(`${place.area ?? ''} ${place.address ?? ''}`);

/** 地域を、都道府県・市区町村・町名に分けて正規化したもの */
type Region = Readonly<{
  /** 都道府県・市・区の名前。「市」「区」などを除いた形も入れる */
  names: ReadonlySet<string>;
  /** 町名の前に付けて書かれうるもの（「東京都台東区」「台東区」など）。長い順 */
  prefixes: readonly string[];
  /** 町名（「上野三丁目」）と、丁目を除いた形（「上野」） */
  towns: readonly string[];
}>;

const parseRegion = (area: string): Region => {
  const [whole = '', ...rest] = area.split(' ');
  const prefecture = Prefecture.of(whole) ?? '';
  const municipality = whole.slice(prefecture.length);
  // 政令指定都市は、市と区に分ける（「横浜市栄区」→「横浜市」「栄区」）
  const [, city = municipality, ward = ''] = /^(.+?市)(.+区)$/.exec(municipality) ?? [];
  const names = [prefecture, municipality, city, ward].flatMap((n) => [n, n.replace(/[都府県市区町村]$/, '')]);
  const town = rest.join('').replace(/^大字/, '');
  return {
    names: new Set([whole, ...names].filter((n) => n !== '').map(normalizeText)),
    prefixes: [whole, municipality, ward].filter((n) => n !== '').map(normalizeText),
    towns: [...new Set([town, town.replace(/[一二三四五六七八九十]+丁目$/, '')])].filter((t) => t !== '').map(
      normalizeText,
    ),
  };
};

const regionCache = new Map<string, Region>();
const regionOf = (area: string): Region => {
  const cached = regionCache.get(area);
  if (cached !== undefined) return cached;
  const region = parseRegion(area);
  regionCache.set(area, region);
  return region;
};

/**
 * 町名の先頭に当たったとき、残りの部分から、同じ土地の町名かを見る。
 * 「上野」に「公園」「桜木」のような語や、「町」・方角が続けば、上野の中の町名とみなす。
 * 1 文字だけ続くもの（「上野毛」「浅草橋」「上野丘」）は、別の土地の名前であることが多いので除く
 */
const isSameLand = (suffix: string): boolean => suffix.length >= 2 || /^[町東西南北]$/.test(suffix);

const scoreTown = (towns: readonly string[], token: string): number => {
  if (towns.includes(token)) return 50;
  // 丁目を除いた形で見る（「上野毛三丁目」の残りを「毛三丁目」と数えないため）
  const base = towns.at(-1);
  return base !== undefined && base.startsWith(token) && isSameLand(base.slice(token.length)) ? 40 : 0;
};

/** 市区町村か町名がそのまま同じなら 50、町名の先頭に当たれば 40。どちらでもなければ 0 */
const scoreRegion = (region: Region, token: string): number => {
  if (region.names.has(token)) return 50;
  const prefix = region.prefixes.find((p) => token.length > p.length && token.startsWith(p));
  return scoreTown(region.towns, prefix === undefined ? token : token.slice(prefix.length));
};

const indexCache = new WeakMap<Place, Index>();

export const searchIndexOf = (place: Place): Index => {
  const cached = indexCache.get(place);
  if (cached) return cached;
  const index: Index = {
    name: normalizeText(place.name),
    area: areaSearchText(place),
    region: place.area,
    extra: kindSearchText(place.genre, Category.of(place), Condition.of(place))
      + place.discounts.map(discountSearchText).join(''),
  };
  indexCache.set(place, index);
  return index;
};

const scoreToken = (index: Index, token: string): number => {
  if (index.name === token) return 100;
  if (index.name.startsWith(token)) return 80;
  if (index.name.includes(token)) return 60;
  if (index.area.includes(token)) {
    // 地名の途中に当たっただけのもの（「上野」で「上野毛」、「京都」で「東京都」）は、下の順位で残す
    return Math.max(30, index.region === undefined ? 0 : scoreRegion(regionOf(index.region), token));
  }
  if (index.extra.includes(token)) return 20;
  return 0;
};

/**
 * 語がその場所にどれだけ当たるか。1 つでも当たらない語があれば 0。
 * 名前に当たるほど高く、地名（そのまま同じ、町名の先頭、途中の順）、種類・条件の順に低くなる
 */
export const searchScore = (place: Place, tokens: readonly string[]): number =>
  tokens.length === 0 ? 1 : scoreIndex(searchIndexOf(place), tokens);

/** 作っておいた索引に語を当てる。searchScore と同じ点数になる */
export const scoreIndex = (index: SearchIndex, tokens: readonly string[]): number => {
  if (tokens.length === 0) return 1;
  let total = 0;
  for (const token of tokens) {
    const s = scoreToken(index, token);
    if (s === 0) return 0;
    total += s;
  }
  return total;
};

type Bounds = Readonly<{ south: number; west: number; north: number; east: number }>;

export type Suggestion =
  | Readonly<{ kind: 'category'; category: CategoryId; label: string; count: number }>
  /** prefecture は、その候補が都道府県そのもののときだけ入る */
  | Readonly<{ kind: 'area'; label: string; count: number; bounds: Bounds; prefecture?: Prefecture }>
  | Readonly<{ kind: 'place'; place: Place }>;

/** 「東京都立川市 緑町」から、都道府県と市区町村の名前を取り出す */
const areaNames = (area: string): string[] => {
  const municipality = area.split(' ')[0] ?? '';
  const prefecture = Prefecture.of(municipality);
  return prefecture === undefined || prefecture === municipality ? [municipality] : [prefecture, municipality];
};

const boundsOf = (places: readonly Place[]): Bounds => {
  let south = 90;
  let west = 180;
  let north = -90;
  let east = -180;
  // バスの路線は、線の全体を含める
  const points = places.flatMap((p) => [[p.lat, p.lon] as const, ...(p.route ?? []).flat()]);
  for (const [lat, lon] of points) {
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lon);
    east = Math.max(east, lon);
  }
  return { south, west, north, east };
};

export type SuggestLimits = Readonly<{ categories: number; areas: number; places: number }>;

const DEFAULT_LIMITS: SuggestLimits = { categories: 2, areas: 3, places: 5 };

/**
 * 入力の途中で出す候補。種類（映画館など）、地域（市区町村・都道府県）、施設の順に並べる
 */
export const placesBounds = boundsOf;

export const suggest = (
  places: readonly Place[],
  keyword: string,
  limits: SuggestLimits = DEFAULT_LIMITS,
): Suggestion[] => {
  const tokens = tokenize(keyword);
  if (tokens.length === 0) return [];
  const whole = tokens.join('');

  const categoryCounts = new Map<CategoryId, number>();
  const areas = new Map<string, Place[]>();
  for (const p of places) {
    const c = Category.of(p);
    if (c !== undefined) categoryCounts.set(c, (categoryCounts.get(c) ?? 0) + 1);
    if (p.area === undefined) continue;
    for (const name of areaNames(p.area)) {
      const list = areas.get(name);
      if (list) list.push(p);
      else areas.set(name, [p]);
    }
  }

  const categories: Suggestion[] = Category.all()
    .filter((c) => [c.label, ...c.keywords].some((k) => normalizeText(k).includes(whole)))
    .flatMap((c) => {
      const count = categoryCounts.get(c.id) ?? 0;
      return count === 0 ? [] : [{ kind: 'category' as const, category: c.id, label: c.label, count }];
    })
    .slice(0, limits.categories);

  const areaSuggestions: Suggestion[] = [...areas.entries()]
    .flatMap(([label, list]) => {
      const n = normalizeText(label);
      // 「立川」で「東京都立川市」に当てる。都道府県名を除いた先頭に当たるものを上にする
      const bare = n.replace(normalizeText(Prefecture.of(label) ?? ''), '') || n;
      const rank = bare.startsWith(whole) || n.startsWith(whole) ? 0 : n.includes(whole) ? 1 : -1;
      if (rank < 0) return [];
      const s = { kind: 'area' as const, label, count: list.length, bounds: boundsOf(list) };
      return [{ rank, s: Prefecture.is(label) ? { ...s, prefecture: label } : s }];
    })
    .sort((a, b) => a.rank - b.rank || b.s.count - a.s.count)
    .slice(0, limits.areas)
    .map((x) => x.s);

  const placeSuggestions: Suggestion[] = places
    .flatMap((p) => {
      const index = searchIndexOf(p);
      // 施設の候補は、名前に当たるものだけにする（地名や種類に当たるものは上の候補で足りる）
      return tokens.every((t) => index.name.includes(t)) ? [{ p, score: searchScore(p, tokens) }] : [];
    })
    .sort((a, b) => b.score - a.score || a.p.name.length - b.p.name.length || a.p.name.localeCompare(b.p.name, 'ja'))
    .slice(0, limits.places)
    .map(({ p }) => ({ kind: 'place' as const, place: p }));

  return [...categories, ...areaSuggestions, ...placeSuggestions];
};
