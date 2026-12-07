import { extractDiscounts } from './discount.ts';
import type { OverpassElement } from './place.ts';
import { FACILITY_VALUES, Rule } from './rule.ts';

/**
 * 日本全体の OSM のデータ（Geofabrik などが配る .osm.pbf）から、場所の候補を取り出す。
 * Overpass API に頼らず、GitHub Actions で毎日データを作るために使う（scripts/build-places.ts）。
 *
 * 流れ:
 * 1. osmium tags-filter で、施設・割引のタグ・ルールの種類（osmFilter）を持つ要素だけに絞る（filterExpressions）
 * 2. osmium add-locations-to-ways で way に座標を書き込み、OPL（1 行 1 要素の文字）で書き出す
 * 3. OPL を読み、Overpass の `out tags center;` と同じ形の要素にする（extractElements）
 */

/** 割引を表す OSM のタグ（discount.ts の extractDiscounts が読むもの） */
const DISCOUNT_KEYS = [
  'fee:disabled',
  'charge:disabled',
  'discount:disabled',
  'fee:conditional',
  'charge:conditional',
  'fee:disabled_assistant',
  'charge:disabled_assistant',
] as const;

/** osmium tags-filter に渡す式（1 行に 1 つ）。どれかに当たる要素を残す */
export const filterExpressions = (rules: readonly Rule[]): string[] => {
  const values = new Map<string, Set<string> | '*'>();
  const add = (key: string, value: string) => {
    const cur = values.get(key);
    if (cur === '*') return;
    if (value === '*') values.set(key, '*');
    else values.set(key, new Set([...(cur ?? []), value]));
  };
  for (const [key, vs] of Object.entries(FACILITY_VALUES)) {
    if (vs === '*') add(key, '*');
    else for (const v of vs) add(key, v);
  }
  for (const key of DISCOUNT_KEYS) add(key, '*');
  for (const r of rules) {
    const filter = r.match.osmFilter;
    if (filter === null) continue;
    const [key, value] = filter.split('=') as [string, string];
    add(key, value);
  }
  return [...values].map(([key, vs]) => (vs === '*' ? `nwr/${key}` : `nwr/${key}=${[...vs].sort().join(',')}`));
};

type LonLat = readonly [number, number];
type BBox = [number, number, number, number];

// OPL は空白・カンマ・= などを %16進数% で書く
const decode = (s: string): string =>
  s.includes('%') ? s.replace(/%([0-9a-fA-F]+)%/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16))) : s;

const parseTags = (field: string): Record<string, string> => {
  const tags: Record<string, string> = {};
  if (field === '') return tags;
  for (const pair of field.split(',')) {
    const eq = pair.indexOf('=');
    if (eq <= 0) continue;
    tags[decode(pair.slice(0, eq))] = decode(pair.slice(eq + 1));
  }
  return tags;
};

type OplLine = Readonly<{
  type: 'node' | 'way' | 'relation';
  id: number;
  tags: Record<string, string>;
  at: LonLat | undefined;
  /** way の点（座標の分かるものだけ） */
  points: LonLat[];
  /** relation の要素（way と node だけ） */
  members: Readonly<{ type: 'node' | 'way'; id: number }>[];
}>;

const TYPE = { n: 'node', w: 'way', r: 'relation' } as const;

/** OPL の 1 行を読む。node・way・relation 以外の行は undefined */
export const parseOplLine = (line: string): OplLine | undefined => {
  const type = TYPE[line[0] as keyof typeof TYPE] as OplLine['type'] | undefined;
  if (type === undefined) return undefined;
  const fields = line.split(' ');
  const id = Number(fields[0]?.slice(1));
  if (!Number.isFinite(id)) return undefined;
  let tags: Record<string, string> = {};
  let x: number | undefined;
  let y: number | undefined;
  const points: LonLat[] = [];
  const members: { type: 'node' | 'way'; id: number }[] = [];
  for (const f of fields.slice(1)) {
    const body = f.slice(1);
    switch (f[0]) {
      case 'T':
        tags = parseTags(body);
        break;
      case 'x':
        x = body === '' ? undefined : Number(body);
        break;
      case 'y':
        y = body === '' ? undefined : Number(body);
        break;
      case 'N':
        // n123x139.1y35.2（座標は add-locations-to-ways で書き込まれたもの）
        for (const ref of body === '' ? [] : body.split(',')) {
          const m = /x(-?[\d.]+)y(-?[\d.]+)$/.exec(ref);
          if (m) points.push([Number(m[1]), Number(m[2])]);
        }
        break;
      case 'M':
        // w12@outer,n3@
        for (const ref of body === '' ? [] : body.split(',')) {
          const kind = ref[0];
          const mid = Number(ref.slice(1, ref.indexOf('@') < 0 ? undefined : ref.indexOf('@')));
          if ((kind === 'w' || kind === 'n') && Number.isFinite(mid)) {
            members.push({ type: kind === 'w' ? 'way' : 'node', id: mid });
          }
        }
        break;
    }
  }
  const at = x !== undefined && y !== undefined && Number.isFinite(x) && Number.isFinite(y)
    ? ([x, y] as const)
    : undefined;
  return { type, id, tags, at, points, members };
};

const extend = (box: BBox | undefined, [lon, lat]: LonLat): BBox =>
  box === undefined
    ? [lon, lat, lon, lat]
    : [Math.min(box[0], lon), Math.min(box[1], lat), Math.max(box[2], lon), Math.max(box[3], lat)];

const centerOf = (box: BBox): { lat: number; lon: number } => ({
  lon: Math.round(((box[0] + box[2]) / 2) * 1e7) / 1e7,
  lat: Math.round(((box[1] + box[3]) / 2) * 1e7) / 1e7,
});

/**
 * 割引のタグがあるか、ルールに当たりうる名前・ブランドを持つ要素か。
 * 日本全体の施設は数十万あり、全部をルールと照らすと遅いので、先にこれで絞る
 */
export const candidateTest = (rules: readonly Rule[]): (tags: Readonly<Record<string, string>>) => boolean => {
  const byRule = Rule.candidateTest(rules);
  return (tags) => byRule(tags) || extractDiscounts(tags).length > 0;
};

/**
 * OPL の行から、Overpass の `out tags center;` と同じ形の要素を作る。
 * way と relation の位置は、Overpass と同じく形を囲む四角の中心にする。
 * relation は way より後ろに書かれるので、使う way の形を先に知るため、行を 2 回読む
 * @param lines 呼ぶたびに最初から行を返す
 * @param keep 残す要素か（タグを見て決める）
 */
export const extractElements = async (
  lines: () => AsyncIterable<string> | Iterable<string>,
  keep: (tags: Readonly<Record<string, string>>) => boolean,
): Promise<OverpassElement[]> => {
  // 1 回目: 残す relation が使う way と node を集める
  const wantedWays = new Set<number>();
  const wantedNodes = new Set<number>();
  for await (const line of lines()) {
    if (line[0] !== 'r') continue;
    const r = parseOplLine(line);
    if (!r || !keep(r.tags)) continue;
    for (const m of r.members) (m.type === 'way' ? wantedWays : wantedNodes).add(m.id);
  }
  // 2 回目: 要素を作る
  const nodes = new Map<number, LonLat>();
  const ways = new Map<number, BBox>();
  const elements: OverpassElement[] = [];
  for await (const line of lines()) {
    const el = parseOplLine(line);
    if (!el) continue;
    const kept = Object.keys(el.tags).length > 0 && keep(el.tags);
    if (el.type === 'node') {
      if (el.at === undefined) continue;
      if (wantedNodes.has(el.id)) nodes.set(el.id, el.at);
      if (kept) elements.push({ type: 'node', id: el.id, lon: el.at[0], lat: el.at[1], tags: el.tags });
      continue;
    }
    if (el.type === 'way') {
      if (!kept && !wantedWays.has(el.id)) continue;
      const box = el.points.reduce<BBox | undefined>(extend, undefined);
      if (box === undefined) continue;
      if (wantedWays.has(el.id)) ways.set(el.id, box);
      if (kept) elements.push({ type: 'way', id: el.id, center: centerOf(box), tags: el.tags });
      continue;
    }
    if (!kept) continue;
    let box: BBox | undefined;
    for (const m of el.members) {
      if (m.type === 'way') {
        const b = ways.get(m.id);
        if (b) box = extend(extend(box, [b[0], b[1]]), [b[2], b[3]]);
      } else {
        const p = nodes.get(m.id);
        if (p) box = extend(box, p);
      }
    }
    if (box !== undefined) elements.push({ type: 'relation', id: el.id, center: centerOf(box), tags: el.tags });
  }
  return elements;
};
