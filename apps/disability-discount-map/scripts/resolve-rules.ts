// ルールの名前に当たる OSM の要素を調べ、src/data/rule-elements.ts に書く。
// 名前で探す Overpass の問い合わせは遅いので、ここで先に済ませ、Worker は要素の ID で取る。
// まだ調べていない名前だけを調べる。--all を付けると、すべての名前を調べ直す（OSM 側の変更を拾う）。
// 途中で失敗した分は調べていないまま残り、Worker が名前で探す。もう一度実行すれば続きから調べる。
// 使い方: pnpm resolve [--all]
import { writeFileSync } from 'node:fs';

import { RULE_ELEMENTS } from '../src/data/rule-elements.ts';
import { incompleteReason, JAPAN_BBOX, OVERPASS_ENDPOINTS } from '../src/domain/overpass.ts';
import { OverpassElementSchema } from '../src/domain/place.ts';
import { Rule } from '../src/domain/rule.ts';
import { RULES } from '../src/domain/rules.ts';

/** 1 回の問い合わせで調べる名前の数 */
const CHUNK = 40;
/** すべてのサーバーが失敗したとき、間をあけてやり直す回数 */
const ROUNDS = 3;
const WAIT_MS = 20_000;

const outPath = new URL('../src/data/rule-elements.ts', import.meta.url);
const all = process.argv.includes('--all');

const names = Rule.names(RULES);
// 今のルールに無い名前は消す
const resolved: Record<string, readonly string[]> = Object.fromEntries(
  names.flatMap((n) => (RULE_ELEMENTS[n] === undefined ? [] : [[n, RULE_ELEMENTS[n]] as const])),
);
const todo = all ? names : names.filter((n) => resolved[n] === undefined);
console.log(`${names.length} 個の名前のうち ${todo.length} 個を調べる`);

const write = () => {
  const sorted = Object.fromEntries(
    Object.entries(resolved).sort(([a], [b]) => a.localeCompare(b, 'ja')).map(([n, ids]) => [n, [...ids].sort()]),
  );
  writeFileSync(
    outPath,
    [
      '// scripts/resolve-rules.ts が作るファイル。手で編集しない。',
      '// ルールの名前 → その名前に当たる OSM の要素。調べたが当たらなかった名前は空の配列',
      `export const RULE_ELEMENTS: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(sorted, null, 2)};`,
      '',
    ].join('\n'),
  );
};

const query = (chunk: readonly string[]): string =>
  [
    `[out:json][timeout:120][bbox:${JAPAN_BBOX}];`,
    '(',
    ...chunk.map((n) => `  ${Rule.nameStatement(n)}`),
    ');',
    'out tags center;',
  ].join('\n');

const run = async (q: string): Promise<unknown[]> => {
  const errors: string[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    if (round > 0) await new Promise((r) => setTimeout(r, WAIT_MS));
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'disability-discount-map/1.0' },
          body: new URLSearchParams({ data: q }),
          signal: AbortSignal.timeout(180_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: unknown = await res.json();
        const incomplete = incompleteReason(json);
        if (incomplete !== undefined) throw new Error(`incomplete: ${incomplete}`);
        const elements = (json as { elements?: unknown }).elements;
        if (!Array.isArray(elements)) throw new Error('no elements');
        return elements;
      } catch (e) {
        errors.push(`${new URL(endpoint).host}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  throw new Error(errors.slice(-OVERPASS_ENDPOINTS.length).join('; '));
};

let failed = 0;
for (let i = 0; i < todo.length; i += CHUNK) {
  const chunk = todo.slice(i, i + CHUNK);
  try {
    const found = new Map<string, string[]>(chunk.map((n) => [n, []]));
    for (const raw of await run(query(chunk))) {
      const parsed = OverpassElementSchema.safeParse(raw);
      if (!parsed.success) continue;
      const el = parsed.data;
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const name = el.tags['name'];
      if (lat === undefined || lon === undefined || name === undefined) continue;
      // 同じ名前の駅や、離れた土地の別の施設は取らない
      const wanted = RULES.some((r) => r.match.names.includes(name) && Rule.matchesAt(r, el.tags, { lat, lon }));
      if (wanted) found.get(name)?.push(`${el.type}/${el.id}`);
    }
    for (const [n, ids] of found) resolved[n] = ids;
    write();
    console.log(`${Math.min(i + CHUNK, todo.length)} / ${todo.length}`);
  } catch (e) {
    failed += chunk.length;
    console.error(`${i}〜: ${e instanceof Error ? e.message : String(e)}`);
  }
}
write();
const elements = new Set(Object.values(resolved).flat());
console.log(`${Object.keys(resolved).length} 個の名前、${elements.size} 個の要素を書いた`);
if (failed > 0) {
  console.error(`${failed} 個の名前は調べられなかった。もう一度実行すると続きから調べる`);
  process.exit(1);
}
