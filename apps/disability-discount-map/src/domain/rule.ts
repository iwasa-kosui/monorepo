import { z } from 'zod';

import { Category } from './category.ts';
import type { Discount } from './discount.ts';
import { Genre } from './genre.ts';
import { distanceKm, type LatLon } from './geo.ts';

/** OSM の「key=value」。value が * なら key があればよい */
const OsmFilterSchema = z.string().regex(/^[a-z_:]+=[^=]+$/);

export const RuleSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  genre: Genre.schema,
  /** 本人の料金（例: 無料、1000円） */
  disabled: z.string().min(1),
  /** 介助者の扱い。無ければ null */
  assistant: z.string().min(1).nullable(),
  conditions: z.string(),
  /**
   * 誰が対象か。residents は、その自治体に住む人（在勤・在学を含むことがある）だけが対象。
   * 細かい範囲は conditions に書く
   */
  eligibility: z.enum(['anyone', 'residents']).default('anyone'),
  /** 公式ページのうち、割引を示している文の引用。確かめ直すときの手がかりにする */
  evidence: z.string().min(1).optional(),
  /** 施設の種類。名前やタグから決まらないときに書く */
  category: Category.schema.optional(),
  sourceUrl: z.url(),
  checkedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  match: z.object({
    /** name タグの完全一致（空白と全角半角は無視） */
    names: z.array(z.string().min(1)),
    /** brand / operator / name の部分一致 */
    brands: z.array(z.string().min(1)),
    /** brands と組み合わせる条件 */
    osmFilter: OsmFilterSchema.nullable(),
  }),
  /**
   * 施設の位置。1 施設だけのルールに書く。
   * 書いたルールは、この近くの OSM の要素にだけ当てる（移転前の古い点などに当てない）。
   * 近くに当たる要素が無ければ、この位置に場所を出す（OSM に施設が無くても地図に出せる）。
   */
  location: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).optional(),
});
export type Rule = z.infer<typeof RuleSchema>;

type Tags = Readonly<Record<string, string>>;

const normalize = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[\s・･]/g, '');

const NAME_KEYS = ['name', 'name:ja', 'official_name', 'alt_name', 'short_name'] as const;
const BRAND_KEYS = ['brand', 'brand:ja', 'brand:en', 'operator', 'operator:ja', 'name', 'name:ja', 'name:en'] as const;

const matchesFilter = (filter: string, tags: Tags): boolean => {
  const [key, value] = filter.split('=') as [string, string];
  const actual = tags[key];
  return actual !== undefined && (value === '*' || actual === value);
};

/**
 * 名前で当てるのは施設そのものだけ。同じ名前の駅・バス停・案内板・信号などを除く。
 */
export const FACILITY_VALUES: Readonly<Record<string, readonly string[] | '*'>> = {
  tourism: ['museum', 'gallery', 'zoo', 'aquarium', 'attraction', 'theme_park'],
  leisure: [
    'park',
    'garden',
    'nature_reserve',
    'sports_centre',
    'sports_hall',
    'swimming_pool',
    'water_park',
    'arena',
    'stadium',
  ],
  amenity: ['arts_centre', 'cinema', 'theatre', 'planetarium', 'public_bath'],
  historic: ['castle', 'palace', 'heritage', 'building', 'monument', 'archaeological_site'],
  building: ['museum', 'conservatory'],
};

export const isFacility = (tags: Tags): boolean =>
  Object.entries(FACILITY_VALUES).some(([k, values]) => {
    const v = tags[k];
    return v !== undefined && (values === '*' || values.includes(v));
  });

const matchesName = (rule: Rule, tags: Tags): boolean => {
  if (rule.match.names.length === 0 || !isFacility(tags)) return false;
  const wanted = new Set(rule.match.names.map(normalize));
  return NAME_KEYS.some((k) => {
    const v = tags[k];
    return v !== undefined && wanted.has(normalize(v));
  });
};

const matchesBrand = (rule: Rule, tags: Tags): boolean => {
  if (rule.match.brands.length === 0) return false;
  if (rule.match.osmFilter !== null && !matchesFilter(rule.match.osmFilter, tags)) return false;
  const brands = rule.match.brands.map(normalize);
  return BRAND_KEYS.some((k) => {
    const v = tags[k];
    if (v === undefined) return false;
    const nv = normalize(v);
    return brands.some((b) => nv.includes(b));
  });
};

/** location のあるルールを当てる範囲（km）。広い公園でも中心がこの範囲に入るように */
export const RULE_LOCATION_RADIUS_KM = 2;

const escapeValue = (s: string): string => s.replace(/["\\]/g, '\\$&');

const isFreeLabel = (label: string): boolean => /^(無料|0円)/.test(label.trim());

export const Rule = {
  schema: RuleSchema,
  /** ブランドで多くの店に当てるルール（チェーン）か */
  isChain: (rule: Rule): boolean => rule.match.brands.length > 0 && rule.location === undefined,
  matches: (rule: Rule, tags: Tags): boolean => matchesName(rule, tags) || matchesBrand(rule, tags),
  /** 位置も見て当てる。location の無いルールは位置を問わない */
  matchesAt: (rule: Rule, tags: Tags, at: LatLon): boolean =>
    Rule.matches(rule, tags)
    && (rule.location === undefined || distanceKm(rule.location, at) <= RULE_LOCATION_RADIUS_KM),
  toDiscounts: (rule: Rule): Discount[] => {
    const common = {
      source: rule.title,
      origin: 'rule' as const,
      sourceUrl: rule.sourceUrl,
      note: rule.conditions === '' ? undefined : `${rule.conditions}（${rule.checkedAt} 時点）`,
      ...(rule.eligibility === 'residents' ? { residentsOnly: true } : {}),
    };
    const out: Discount[] = [{ target: 'disabled', free: isFreeLabel(rule.disabled), label: rule.disabled, ...common }];
    if (rule.assistant !== null) {
      out.push({ target: 'assistant', free: /無料/.test(rule.assistant), label: rule.assistant, ...common });
    }
    return out;
  },
  /**
   * ルールに当たりうる要素かを、名前とブランドの文字だけですばやく見る（施設の種類や位置は見ない）。
   * 日本全体の要素から、Rule.matchesAt で確かめる候補を絞るのに使う
   */
  candidateTest: (rules: readonly Rule[]): (tags: Tags) => boolean => {
    const names = new Set(rules.flatMap((r) => r.match.names).map(normalize));
    const brands = [...new Set(rules.flatMap((r) => r.match.brands).map(normalize))];
    return (tags) =>
      NAME_KEYS.some((k) => {
        const v = tags[k];
        return v !== undefined && names.has(normalize(v));
      })
      || BRAND_KEYS.some((k) => {
        const v = tags[k];
        if (v === undefined) return false;
        const nv = normalize(v);
        return brands.some((b) => nv.includes(b));
      });
  },
  /** 名前で当てるルールの、すべての名前（重複なし） */
  names: (rules: readonly Rule[]): string[] => [...new Set(rules.flatMap((r) => r.match.names))],
  /** その名前の要素を日本全体から探す Overpass QL の文 */
  nameStatement: (name: string): string => `nwr["name"="${escapeValue(name)}"];`,
  /**
   * ルールに当たりうる要素を集めるための Overpass QL の文（bbox は呼び出し側で付ける）。
   * @param resolvedNames 当たる要素をもう調べてある名前（src/data/rule-elements.ts）。
   *   名前で探す文は 1 つごとに時間がかかるので、調べてある名前は文にせず、要素の ID で取る
   */
  overpassStatements: (rules: readonly Rule[], resolvedNames: ReadonlySet<string> = new Set()): string[] => {
    const statements = new Set<string>();
    const escape = (s: string) => s.replace(/[\\^$.*+?()[\]{}|"]/g, '\\$&');
    // 位置を書いたルールは、要素に当たらなくてもその位置に場所を出せるので、まだ調べていない名前は探さない。
    // ルールを足した直後に名前の文が増えて、取得が時間切れになるのを防ぐ（調べ終われば ID で取る）
    for (const name of Rule.names(rules.filter((r) => r.location === undefined))) {
      if (!resolvedNames.has(name)) statements.add(Rule.nameStatement(name));
    }
    for (const r of rules) {
      if (r.match.brands.length === 0) continue;
      const filter = r.match.osmFilter;
      if (filter !== null) {
        // キーの正規表現は Overpass で遅いので、種類（例: amenity=cinema）でまとめて取り、ブランドはコードで絞る
        const [k, v] = filter.split('=') as [string, string];
        statements.add(v === '*' ? `nwr["${k}"];` : `nwr["${k}"="${escapeValue(v)}"];`);
      } else {
        const brandRe = r.match.brands.map(escape).join('|');
        statements.add(`nwr["brand"~"${brandRe}",i];`);
        statements.add(`nwr["operator"~"${brandRe}",i];`);
      }
    }
    return [...statements];
  },
} as const;
