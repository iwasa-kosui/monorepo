import { z } from 'zod';

export const DiscountSchema = z.object({
  /** 割引の対象。disabled は本人、assistant は介助者。 */
  target: z.enum(['disabled', 'assistant']),
  /** 無料かどうか */
  free: z.boolean(),
  /** 画面に出す料金の表記（例: 「無料」「500円」） */
  label: z.string(),
  /** 根拠。OSM ならタグ（例: charge:disabled=500 JPY。台帳に移したときのまま）、ルールならルール名 */
  source: z.string(),
  /** 情報の出どころ。osm は台帳に移した OSM のタグ、rule は制度・チェーン共通のルール、submission は利用者の投稿 */
  origin: z.enum(['osm', 'rule', 'submission']),
  /** 根拠のページ */
  sourceUrl: z.string().optional(),
  /** 条件や補足 */
  note: z.string().optional(),
  /** その自治体に住む人だけが対象なら true */
  residentsOnly: z.boolean().optional(),
});
export type Discount = z.infer<typeof DiscountSchema>;
