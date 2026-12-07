import { Category, type CategoryId } from './category.ts';
import { Condition } from './condition.ts';
import { Genre } from './genre.ts';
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

type Index = Readonly<{ name: string; area: string; extra: string }>;

const indexCache = new WeakMap<Place, Index>();

const indexOf = (place: Place): Index => {
  const cached = indexCache.get(place);
  if (cached) return cached;
  const category = Category.of(place);
  const info = category === undefined ? undefined : Category.info(category);
  const index: Index = {
    name: normalizeText(place.name),
    area: normalizeText(`${place.area ?? ''} ${place.address ?? ''}`),
    // 「上野 無料」「映画 ミライロ」のように、種類や条件の言葉でも探せるようにする
    extra: normalizeText(
      [
        Genre.info(place.genre).label,
        info?.label ?? '',
        ...(info?.keywords ?? []),
        ...Condition.of(place).flatMap((id) => [Condition.info(id).label, ...Condition.info(id).keywords]),
        ...place.discounts.map((d) => (d.origin === 'osm' ? '' : d.source)),
      ].join(' '),
    ),
  };
  indexCache.set(place, index);
  return index;
};

const scoreToken = (index: Index, token: string): number => {
  if (index.name === token) return 100;
  if (index.name.startsWith(token)) return 80;
  if (index.name.includes(token)) return 60;
  if (index.area.includes(token)) return 30;
  if (index.extra.includes(token)) return 20;
  return 0;
};

/**
 * 語がその場所にどれだけ当たるか。1 つでも当たらない語があれば 0。
 * 名前に当たるほど高く、地名、種類・条件の順に低くなる
 */
export const searchScore = (place: Place, tokens: readonly string[]): number => {
  if (tokens.length === 0) return 1;
  const index = indexOf(place);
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
  for (const p of places) {
    south = Math.min(south, p.lat);
    north = Math.max(north, p.lat);
    west = Math.min(west, p.lon);
    east = Math.max(east, p.lon);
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
      const index = indexOf(p);
      // 施設の候補は、名前に当たるものだけにする（地名や種類に当たるものは上の候補で足りる）
      return tokens.every((t) => index.name.includes(t)) ? [{ p, score: searchScore(p, tokens) }] : [];
    })
    .sort((a, b) => b.score - a.score || a.p.name.length - b.p.name.length || a.p.name.localeCompare(b.p.name, 'ja'))
    .slice(0, limits.places)
    .map(({ p }) => ({ kind: 'place' as const, place: p }));

  return [...categories, ...areaSuggestions, ...placeSuggestions];
};
