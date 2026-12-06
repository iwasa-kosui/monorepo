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
