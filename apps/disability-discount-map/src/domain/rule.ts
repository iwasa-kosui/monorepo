import { z } from 'zod';

import { Category } from './category.ts';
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
    /** 施設の名前。Overture の施設を位置と名前で探すのに使う（空白と全角半角は無視） */
    names: z.array(z.string().min(1)),
    /** チェーンのブランド。Overture の店の名前かブランドの部分一致で当てる */
    brands: z.array(z.string().min(1)),
    /** brands と組み合わせる店の種類（OSM の書き方。Overture の種類への対応は overture.ts の OVERTURE_CATEGORIES） */
    osmFilter: OsmFilterSchema.nullable(),
  }),
  /**
   * 施設の位置。1 施設だけのルールに書く。
   * 台帳の施設（src/data/facilities.ts）にこのルールが当たっていなければ、この位置に場所を出す。
   * 位置は、近くで名前の合う Overture の施設があれば、その位置に直す。
   */
  location: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).optional(),
});
export type Rule = z.infer<typeof RuleSchema>;

type Tags = Readonly<Record<string, string>>;

const normalize = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[\s・･]/g, '');

const NAME_KEYS = ['name', 'name:ja', 'official_name', 'alt_name', 'short_name'] as const;
const BRAND_KEYS = ['brand', 'brand:ja', 'brand:en', 'operator', 'operator:ja', 'name', 'name:ja', 'name:en'] as const;

/** location のあるルールを当てる範囲（km）。広い公園でも中心がこの範囲に入るように */
export const RULE_LOCATION_RADIUS_KM = 2;

const isFreeLabel = (label: string): boolean => /^(無料|0円)/.test(label.trim());

export const Rule = {
  schema: RuleSchema,
  /** ブランドで多くの店に当てるルール（チェーン）か */
  isChain: (rule: Rule): boolean => rule.match.brands.length > 0 && rule.location === undefined,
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
} as const;
