import type { Discount } from './discount.ts';
import type { Place } from './place.ts';

const ORIGIN_PRIORITY: readonly Discount['origin'][] = ['rule', 'osm', 'submission'];

const pick = (place: Place, target: Discount['target']): Discount | undefined => {
  for (const origin of ORIGIN_PRIORITY) {
    const d = place.discounts.find((x) => x.target === target && x.origin === origin);
    if (d) return d;
  }
  return undefined;
};

/** 一覧に出す 1 行の要約 */
export type PlaceSummary = Readonly<{
  disabled: Discount | undefined;
  assistant: Discount | undefined;
  /** 一番確かな情報源（公式の制度 > OSM > 投稿） */
  origin: Discount['origin'];
}>;

export const summarize = (place: Place): PlaceSummary => {
  const origin = ORIGIN_PRIORITY.find((o) => place.discounts.some((d) => d.origin === o)) ?? 'submission';
  return { disabled: pick(place, 'disabled'), assistant: pick(place, 'assistant'), origin };
};

/** 地図のマーカーに添える、本人の料金の短い札（例: 無料、半額、1000円） */
export type PriceBadge = Readonly<{ text: string; free: boolean }>;

const BADGE_MAX = 6;

export const priceBadge = (place: Place): PriceBadge | undefined => {
  const d = pick(place, 'disabled');
  if (!d) return undefined;
  if (d.free) return { text: '無料', free: true };
  // 本人は通常料金で、介助者だけが無料になる施設（例: レゴランド）
  if (/^通常料金(?:$|[（(])/.test(d.label)) {
    return pick(place, 'assistant')?.free ? { text: '付添無料', free: false } : undefined;
  }
  // 「150円 / 100円」「1000円（平日）」などは最初の区切りまでにする
  const head = d.label.split(/[\s/／（(、,]/)[0] ?? '';
  if (head === '' || head.length > BADGE_MAX) return { text: '割引', free: false };
  return { text: head, free: false };
};
