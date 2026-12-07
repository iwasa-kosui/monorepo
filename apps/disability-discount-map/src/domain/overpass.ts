import { Rule } from './rule.ts';
import { RULES } from './rules.ts';

/** 日本とその周辺を覆う範囲（south,west,north,east） */
export const JAPAN_BBOX = '20,122,46,154';

/** 障害者割引・介助者割引を表すタグを持つ要素を集める Overpass QL */
export const buildOverpassQuery = (bbox: string = JAPAN_BBOX, rules: readonly Rule[] = RULES): string =>
  [
    `[out:json][timeout:120][bbox:${bbox}];`,
    '(',
    '  nwr["fee:disabled"="no"];',
    '  nwr["charge:disabled"];',
    '  nwr["discount:disabled"="yes"];',
    '  nwr["fee:conditional"~"disab|handicap|wheelchair",i];',
    '  nwr["charge:conditional"~"disab|handicap|wheelchair",i];',
    '  nwr["fee:disabled_assistant"="no"];',
    '  nwr["charge:disabled_assistant"];',
    ...Rule.overpassStatements(rules).map((st) => `  ${st}`),
    ');',
    'out tags center;',
  ].join('\n');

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
