import { z } from 'zod';

export const DiscountSchema = z.object({
  /** 割引の対象。disabled は本人、assistant は介助者。 */
  target: z.enum(['disabled', 'assistant']),
  /** 無料かどうか */
  free: z.boolean(),
  /** 画面に出す料金の表記（例: 「無料」「500円」） */
  label: z.string(),
  /** 根拠。OSM ならタグ（例: charge:disabled=500 JPY）、ルールならルール名 */
  source: z.string(),
  /** 情報の出どころ。osm は OSM のタグ、rule は制度・チェーン共通のルール、submission は利用者の投稿 */
  origin: z.enum(['osm', 'rule', 'submission']),
  /** 根拠のページ */
  sourceUrl: z.string().optional(),
  /** 条件や補足 */
  note: z.string().optional(),
  /** その自治体に住む人だけが対象なら true */
  residentsOnly: z.boolean().optional(),
});
export type Discount = z.infer<typeof DiscountSchema>;

type Tags = Readonly<Record<string, string>>;

const DISABILITY_CONDITION = /disab|handicap|wheelchair/i;

const isZeroCharge = (value: string): boolean => /^\s*0+(?:[.,]0+)?\s*(?:[A-Z]{3})?\s*$/.test(value);

/** 「500 JPY;300 JPY/child」のような料金表記を「500円 / 300円/child」にする */
export const formatCharge = (value: string): string =>
  value
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => (isZeroCharge(part) ? '無料' : part.replace(/(\d[\d,.]*)\s*JPY/g, '$1円')))
    .join(' / ');

/**
 * 条件付きタグ（fee:conditional / charge:conditional）を「値 @ 条件」の組に分ける。
 * 例: "no @ (age < 6); 50 JPY @ (disabled)" → [["no", "age < 6"], ["50 JPY", "disabled"]]
 */
export const splitConditional = (value: string): [string, string][] => {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of value) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ';' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts.flatMap((part) => {
    const at = part.indexOf('@');
    if (at < 0) return [];
    const v = part.slice(0, at).trim();
    const cond = part.slice(at + 1).replace(/[()[\]]/g, '').trim();
    return v === '' ? [] : [[v, cond] as [string, string]];
  });
};

const fromCharge = (target: Discount['target'], charge: string, source: string): Discount => ({
  target,
  free: isZeroCharge(charge),
  label: formatCharge(charge),
  source,
  origin: 'osm',
});

const free = (target: Discount['target'], source: string): Discount => ({
  target,
  free: true,
  label: '無料',
  source,
  origin: 'osm',
});

/** OSM のタグから障害者割引・介助者割引の情報を取り出す。見つからなければ空配列。 */
export const extractDiscounts = (tags: Tags): Discount[] => {
  const discounts: Discount[] = [];

  const chargeDisabled = tags['charge:disabled'];
  const feeDisabled = tags['fee:disabled'];
  if (chargeDisabled !== undefined) {
    discounts.push(fromCharge('disabled', chargeDisabled, `charge:disabled=${chargeDisabled}`));
  } else if (feeDisabled === 'no') {
    discounts.push(free('disabled', 'fee:disabled=no'));
  }

  const chargeCond = tags['charge:conditional'];
  if (chargeCond !== undefined) {
    for (const [v, cond] of splitConditional(chargeCond)) {
      if (DISABILITY_CONDITION.test(cond)) {
        discounts.push(fromCharge('disabled', v, `charge:conditional=${v} @ (${cond})`));
      }
    }
  }
  const feeCond = tags['fee:conditional'];
  if (feeCond !== undefined) {
    for (const [v, cond] of splitConditional(feeCond)) {
      if (v === 'no' && DISABILITY_CONDITION.test(cond)) {
        discounts.push(free('disabled', `fee:conditional=no @ (${cond})`));
      }
    }
  }

  if (tags['discount:disabled'] === 'yes' && !discounts.some((d) => d.target === 'disabled')) {
    discounts.push({
      target: 'disabled',
      free: false,
      label: '割引あり',
      source: 'discount:disabled=yes',
      origin: 'osm',
    });
  }

  const chargeAssistant = tags['charge:disabled_assistant'];
  const feeAssistant = tags['fee:disabled_assistant'];
  if (chargeAssistant !== undefined) {
    discounts.push(fromCharge('assistant', chargeAssistant, `charge:disabled_assistant=${chargeAssistant}`));
  } else if (feeAssistant === 'no') {
    discounts.push(free('assistant', 'fee:disabled_assistant=no'));
  }

  return discounts;
};
