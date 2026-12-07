import { RULE_ELEMENTS } from '../data/rule-elements.ts';
import { Rule } from './rule.ts';
import { RULES } from './rules.ts';

/** 日本とその周辺を覆う範囲（south,west,north,east） */
export const JAPAN_BBOX = '20,122,46,154';

/**
 * ルールの名前 → その名前に当たる OSM の要素（node/123 など）。scripts/resolve-rules.ts が調べて作る。
 * 調べたが当たらなかった名前は空の配列。まだ調べていない名前は入っていない
 */
export type ResolvedRules = Readonly<Record<string, readonly string[]>>;

const TYPES = ['node', 'way', 'relation'] as const;

/** 要素の ID で取る文。ID で取るのは Overpass でいちばん軽い */
export const idStatements = (elements: readonly string[]): string[] =>
  TYPES.flatMap((type) => {
    const ids = elements.flatMap((e) => {
      const [t, id] = e.split('/');
      return t === type && id !== undefined && /^\d+$/.test(id) ? [id] : [];
    });
    return ids.length === 0 ? [] : [`${type}(id:${ids.join(',')});`];
  });

/**
 * 場所のデータを集める Overpass QL。
 * 名前で探す文は 1 つごとに時間がかかり、ルールが増えると時間切れになる。
 * そこで、名前に当たる要素はあらかじめ調べておき（pnpm resolve）、ここでは ID で取る。
 * まだ調べていない名前だけ、名前で探す文にする
 */
export const buildOverpassQuery = (
  bbox: string = JAPAN_BBOX,
  rules: readonly Rule[] = RULES,
  resolved: ResolvedRules = RULE_ELEMENTS,
): string => {
  // 今のルールに無い名前の要素は取らない（ルールを消したあと、調べ直すまでの間）
  const names = Rule.names(rules).filter((n) => resolved[n] !== undefined);
  const elements = [...new Set(names.flatMap((n) => resolved[n] ?? []))];
  return [
    `[out:json][timeout:120][bbox:${bbox}];`,
    '(',
    '  nwr["fee:disabled"="no"];',
    '  nwr["charge:disabled"];',
    '  nwr["discount:disabled"="yes"];',
    '  nwr["fee:conditional"~"disab|handicap|wheelchair",i];',
    '  nwr["charge:conditional"~"disab|handicap|wheelchair",i];',
    '  nwr["fee:disabled_assistant"="no"];',
    '  nwr["charge:disabled_assistant"];',
    ...[...Rule.overpassStatements(rules, new Set(names)), ...idStatements(elements)].map((st) => `  ${st}`),
    ');',
    'out tags center;',
  ].join('\n');
};

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
] as const;

/**
 * Overpass は処理が時間切れなどで止まっても HTTP 200 で途中までの結果を返し、remark に理由を書く。
 * 途中までの結果をキャッシュしないよう、remark があれば不完全とみなしてその文を返す。
 */
export const incompleteReason = (json: unknown): string | undefined => {
  if (typeof json !== 'object' || json === null) return undefined;
  const remark = (json as { remark?: unknown }).remark;
  return typeof remark === 'string' && remark.trim() !== '' ? remark.trim() : undefined;
};
