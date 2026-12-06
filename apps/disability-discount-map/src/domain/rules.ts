import { Rule } from './rule.ts';

/**
 * 制度・チェーン単位の障害者割引のルール。
 * 公式ページで確かめたものだけを入れ、sourceUrl と checkedAt を必ず書く。
 */
const RAW_RULES: unknown[] = [];

export const RULES: readonly Rule[] = RAW_RULES.map((r) => Rule.schema.parse(r));
