import { z } from 'zod';

import type { Discount } from './discount.ts';
import { Genre } from './genre.ts';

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
const FACILITY_VALUES: Readonly<Record<string, readonly string[] | '*'>> = {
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

const isFreeLabel = (label: string): boolean => /^(無料|0円)/.test(label.trim());

export const Rule = {
  schema: RuleSchema,
  matches: (rule: Rule, tags: Tags): boolean => matchesName(rule, tags) || matchesBrand(rule, tags),
  toDiscounts: (rule: Rule): Discount[] => {
    const common = {
      source: rule.title,
      origin: 'rule' as const,
      sourceUrl: rule.sourceUrl,
      note: rule.conditions === '' ? undefined : `${rule.conditions}（${rule.checkedAt} 時点）`,
    };
    const out: Discount[] = [{ target: 'disabled', free: isFreeLabel(rule.disabled), label: rule.disabled, ...common }];
    if (rule.assistant !== null) {
      out.push({ target: 'assistant', free: /無料/.test(rule.assistant), label: rule.assistant, ...common });
    }
    return out;
  },
  /** ルールに当たりうる要素を集めるための Overpass QL の文（bbox は呼び出し側で付ける） */
  overpassStatements: (rules: readonly Rule[]): string[] => {
    const statements = new Set<string>();
    const names = [...new Set(rules.flatMap((r) => r.match.names))];
    const escape = (s: string) => s.replace(/[\\^$.*+?()[\]{}|"]/g, '\\$&');
    const escapeValue = (s: string) => s.replace(/["\\]/g, '\\$&');
    // 正規表現で名前を探すと Overpass が遅くなるので、完全一致の文を並べる
    for (const name of names) statements.add(`nwr["name"="${escapeValue(name)}"];`);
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
