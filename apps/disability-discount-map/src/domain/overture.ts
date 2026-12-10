import { z } from 'zod';

import { Category } from './category.ts';
import { distanceKm } from './geo.ts';
import { Place } from './place.ts';
import { PREFECTURES } from './prefecture.ts';
import { Rule, RULE_LOCATION_RADIUS_KM } from './rule.ts';

/**
 * Overture Maps の places から、照合に使う列だけを取り出したもの（scripts/fetch-overture.ts が作る）。
 * 台帳（ルール）の施設の位置・公式サイト・電話・住所を補い、チェーンの店舗を増やすのに使う
 */
export const OverturePlaceSchema = z.object({
  id: z.string().regex(/^[0-9a-f-]{36}$/),
  name: z.string().min(1),
  brand: z.string().min(1).optional(),
  /** basic_category（例: movie_theater, music_venue, rental_service） */
  category: z.string().min(1).optional(),
  confidence: z.number().min(0).max(1),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  website: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  /** ISO 3166-2 の地域（例: JP-13） */
  region: z.string().min(1).optional(),
});
export type OverturePlace = z.infer<typeof OverturePlaceSchema>;

/**
 * チェーンのルールの osmFilter に当たる、Overture の basic_category。
 * ここに無い osmFilter（leisure=* など）は種類を問わない
 */
export const OVERTURE_CATEGORIES: Readonly<Record<string, readonly string[]>> = {
  'amenity=cinema': ['movie_theater', 'cinema'],
  'amenity=karaoke_box': ['music_venue', 'karaoke'],
  'amenity=car_rental': ['rental_service', 'car_rental_agency', 'car_rental'],
  'amenity=planetarium': ['planetarium'],
  // ラウンドワンは、ボウリング・ゲーム・スポッチャが別の種類で入っている
  'leisure=bowling_alley': [
    'bowling_alley',
    'arcade',
    'sport_or_fitness_facility',
    'sports_and_recreation',
    'amusement_park',
  ],
};

/** 新しい店として出すのに要る確からしさ。低いものは閉店や誤りが多い */
export const MIN_CHAIN_CONFIDENCE = 0.5;
/** チェーンの店が同じ店か見る距離（km）。OSM と Overture で 100m ほどずれることがある */
export const SAME_STORE_KM = 0.2;

const normalize = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[\s・･]/g, '');

/** 施設の名前を含むだけの、別の店（館内の食堂や売店、駐車場、駅など）の種類 */
const NOT_FACILITY = /restaurant|cafe|coffee|bar|store|shop|bakery|food|parking|station|stop|hotel|lodging|atm/;

const PREFECTURE_PREFIX = new RegExp(`^(${PREFECTURES.join('|')})`);

/** 住所。都道府県が書かれていなければ、地域のコードから足す（都道府県で絞り込めるように） */
export const formatAddress = (o: Pick<OverturePlace, 'address' | 'region'>): string | undefined => {
  const address = o.address?.trim();
  if (address === undefined || address === '') return undefined;
  if (PREFECTURE_PREFIX.test(address)) return address;
  const code = /^JP-(\d{2})$/.exec(o.region ?? '')?.[1];
  const prefecture = code === undefined ? undefined : PREFECTURES[Number(code) - 1];
  return prefecture === undefined ? address : `${prefecture}${address}`;
};

const normalizeWebsite = (url: string | undefined): string | undefined => {
  if (url === undefined) return undefined;
  try {
    const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
};

/** 電話番号。+81 の国番号を、日本で掛けるときの 0 に直す */
export const formatPhone = (phone: string | undefined): string | undefined => {
  if (phone === undefined) return undefined;
  const trimmed = phone.trim();
  const national = trimmed.replace(/^\+81[\s-]?(?:\(0\))?/, '0');
  return /^[0-9()\s-]{9,}$/.test(national) ? national : undefined;
};

const nameMatches = (names: readonly string[], name: string): 'exact' | 'contains' | undefined => {
  const n = normalize(name);
  if (names.includes(n)) return 'exact';
  return n.length >= 4 && names.some((w) => w.length >= 4 && (n.includes(w) || w.includes(n))) ? 'contains' : undefined;
};

/** 名前を含むだけのものを当てる範囲（km）。同じ名前の公園と、その中の別の施設を取り違えないよう狭くする */
const CONTAINS_RADIUS_KM = 1;

/** 位置のあるルールを置くます目の大きさ（度）。ルールを当てる範囲（2km）より大きくする */
const CELL = 0.03;
const cellKey = (lat: number, lon: number): string => `${Math.floor(lat / CELL)},${Math.floor(lon / CELL)}`;

/** 名前と位置で Overture の施設を探す相手（位置のあるルール、台帳の施設） */
export type NamedPoint = Readonly<{ names: readonly string[]; lat: number; lon: number }>;

/**
 * 名前と位置で Overture の施設を探す。位置の近く（radiusKm 以内）で名前の合うもののうち、
 * 名前がそのまま同じもの、近いものの順に選ぶ。名前を含むだけのものは 1km 以内に限り、館内の店や駐車場を除く
 */
export const findNear = (
  at: NamedPoint,
  candidates: readonly OverturePlace[],
  radiusKm = RULE_LOCATION_RADIUS_KM,
): OverturePlace | undefined => {
  if (at.names.length === 0) return undefined;
  const names = at.names.map(normalize);
  const scored = candidates.flatMap((o) => {
    const d = distanceKm(at, o);
    if (d > radiusKm) return [];
    const m = nameMatches(names, o.name);
    if (m === 'exact') return [{ o, d, exact: 0 }];
    return m === 'contains' && d <= CONTAINS_RADIUS_KM && !NOT_FACILITY.test(o.category ?? '')
      ? [{ o, d, exact: 1 }]
      : [];
  });
  scored.sort((a, b) => a.exact - b.exact || a.d - b.d);
  return scored[0]?.o;
};

/** 位置のあるルールの施設を Overture から探す */
export const findLocated = (rule: Rule, candidates: readonly OverturePlace[]): OverturePlace | undefined =>
  rule.location === undefined
    ? undefined
    : findNear({ names: rule.match.names, ...rule.location }, candidates);

/** 台帳の施設か。ルールの位置・Overture・投稿から作った場所は除く */
const isRegistered = (p: Place): boolean => /^(node|way|relation|facility)\//.test(p.id);

/** チェーンのルールの店か。ブランドが名前かブランドに含まれ、種類が合うもの */
export const matchesChain = (rule: Rule, o: OverturePlace): boolean => {
  if (!Rule.isChain(rule)) return false;
  const filter = rule.match.osmFilter;
  const categories = filter === null ? undefined : OVERTURE_CATEGORIES[filter];
  if (categories !== undefined && !categories.includes(o.category ?? '')) return false;
  const texts = [o.name, o.brand ?? ''].map(normalize);
  return rule.match.brands.map(normalize).some((b) => texts.some((t) => t.includes(b)));
};

/** 足りない情報だけを Overture から補う（台帳の情報を上書きしない） */
const fill = (p: Place, o: OverturePlace): Place => ({
  ...p,
  website: p.website ?? normalizeWebsite(o.website),
  phone: p.phone ?? formatPhone(o.phone),
  address: p.address ?? formatAddress(o),
});

const hasRule = (p: Place, rule: Rule): boolean =>
  p.discounts.some((d) => d.origin === 'rule' && d.source === rule.title);

/** OSM の osmFilter（例: amenity=cinema）を、種類を見分けるためのタグにする */
const filterTags = (rule: Rule): Record<string, string> => {
  const [k, v] = (rule.match.osmFilter ?? '').split('=');
  return k !== undefined && v !== undefined && v !== '*' ? { [k]: v } : {};
};

export const Overture = {
  schema: OverturePlaceSchema,
  /**
   * ルールに当たりうる場所かを、すばやく見る。日本全体（約 300 万件）から候補を絞るのに使う。
   * チェーンのブランドと名前の完全一致（Rule.candidateTest）に加えて、位置のあるルールと台帳の施設の近くでは
   * 名前の部分一致も残す
   */
  candidateTest: (
    rules: readonly Rule[],
    points: readonly NamedPoint[] = [],
  ): (o: Pick<OverturePlace, 'name' | 'brand' | 'lat' | 'lon'>) => boolean => {
    const byName = Rule.candidateTest(rules);
    const cells = new Map<string, string[]>();
    const located = rules.flatMap((r) => (r.location === undefined ? [] : [{ names: r.match.names, ...r.location }]));
    for (const p of [...located, ...points]) {
      const names = p.names.map(normalize);
      for (const dLat of [-CELL, 0, CELL]) {
        for (const dLon of [-CELL, 0, CELL]) {
          const key = cellKey(p.lat + dLat, p.lon + dLon);
          cells.set(key, [...(cells.get(key) ?? []), ...names]);
        }
      }
    }
    return (o) =>
      byName({ name: o.name, ...(o.brand === undefined ? {} : { brand: o.brand }) })
      || nameMatches(cells.get(cellKey(o.lat, o.lon)) ?? [], o.name) !== undefined;
  },
  /**
   * 台帳（施設とルール）から作った場所に、Overture の情報を足す。
   * - 位置のあるルール: 台帳の施設が無くルールの位置に出していた場所は、Overture の施設の位置に直す
   * - 台帳の施設・位置のあるルール: 名前と位置の合う Overture の施設から、足りない公式サイト・電話・住所を補う
   * - チェーンのルール: 台帳に無い店を新しい場所（overture/<id>）として足す。台帳にある店は情報を補う
   */
  supplement: (places: readonly Place[], overture: readonly OverturePlace[], rules: readonly Rule[]): Place[] => {
    const out = [...places];
    const byId = new Map<string, number>(out.map((p, i) => [p.id, i]));

    for (const rule of rules) {
      const loc = rule.location;
      if (loc === undefined) continue;
      const o = findLocated(rule, overture);
      if (o === undefined) continue;
      const fallback = byId.get(`rule/${rule.id}`);
      if (fallback !== undefined) {
        const p = out[fallback] as Place;
        out[fallback] = fill({ ...p, lat: o.lat, lon: o.lon }, o);
        continue;
      }
      for (const [i, p] of out.entries()) {
        if (hasRule(p, rule) && distanceKm(loc, p) <= RULE_LOCATION_RADIUS_KM) out[i] = fill(p, o);
      }
    }

    for (const [i, p] of out.entries()) {
      if (!isRegistered(p) || p.chain === true) continue;
      const o = findNear({ names: [p.name], lat: p.lat, lon: p.lon }, overture, CONTAINS_RADIUS_KM);
      if (o !== undefined) out[i] = fill(p, o);
    }

    const chains = rules.filter(Rule.isChain);
    const stores = overture
      .filter((o) => o.confidence >= MIN_CHAIN_CONFIDENCE)
      .map((o) => ({ o, rules: chains.filter((r) => matchesChain(r, o)) }))
      .filter((s) => s.rules.length > 0)
      // 同じ店が重なって入っているときは、確からしいほうを残す
      .sort((a, b) => b.o.confidence - a.o.confidence || a.o.id.localeCompare(b.o.id));
    for (const { o, rules: matched } of stores) {
      const same = out.findIndex((p) => matched.some((r) => hasRule(p, r)) && distanceKm(p, o) <= SAME_STORE_KM);
      if (same >= 0) {
        out[same] = fill(out[same] as Place, o);
        continue;
      }
      const first = matched[0] as Rule;
      const name = o.name;
      const place = Place.schema.safeParse(fill({
        id: `overture/${o.id}`,
        name,
        hasName: true,
        lat: o.lat,
        lon: o.lon,
        genre: first.genre,
        category: first.category ?? Category.classify({ tags: filterTags(first), name, genre: first.genre }),
        chain: true,
        discounts: matched.flatMap(Rule.toDiscounts),
      } as Place, o));
      if (place.success) out.push(place.data);
    }
    return out;
  },
} as const;
