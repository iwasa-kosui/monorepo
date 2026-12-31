// 台帳にあるバスの路線（OSM の type=route のリレーション）の形を OSM の API から取り、src/data/place-routes.ts に書く。
// 既に求めた路線は取り直さない（--all で全部取り直す）。
// 使い方: pnpm routes [--all]
import { writeFileSync } from 'node:fs';

import { FACILITIES } from '../src/data/facilities.ts';
import { PLACE_ROUTES } from '../src/data/place-routes.ts';
import { Route, type RoutePoint } from '../src/domain/route.ts';

const API = 'https://api.openstreetmap.org/api/0.6';
/** OSM のサーバーに負担をかけないよう、1 件ずつ間をあける */
const INTERVAL_MS = 500;
/** 点を減らすときに許すずれ（m） */
const TOLERANCE_M = 4;

type Member = { type: string; ref: number; role: string };
type Element =
  | { type: 'node'; id: number; lat: number; lon: number }
  | { type: 'way'; id: number; nodes: number[] }
  | { type: 'relation'; id: number; tags?: Record<string, string>; members: Member[] };

const round = (n: number): number => Math.round(n * 1e5) / 1e5;

const all = process.argv.includes('--all');
const routes: Record<string, Route> = all ? {} : { ...PLACE_ROUTES };

for (const f of FACILITIES) {
  if (!f.id.startsWith('relation/') || f.genre !== 'transport' || routes[f.id] !== undefined) continue;
  const res = await fetch(`${API}/${f.id}/full.json`, {
    headers: { 'User-Agent': 'osm-route-fetcher/1.0' },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`${f.id}: HTTP ${res.status}`);
  const { elements } = (await res.json()) as { elements: Element[] };
  await new Promise((r) => setTimeout(r, INTERVAL_MS));

  const relation = elements.find((e) => e.type === 'relation' && `relation/${e.id}` === f.id);
  if (relation?.type !== 'relation' || relation.tags?.['type'] !== 'route') {
    console.log(`${f.id} ${f.name}: 路線ではない`);
    continue;
  }
  const nodes = new Map<number, RoutePoint>();
  const ways = new Map<number, number[]>();
  for (const e of elements) {
    if (e.type === 'node') nodes.set(e.id, [round(e.lat), round(e.lon)]);
    if (e.type === 'way') ways.set(e.id, e.nodes);
  }
  // 停留所やのりば（platform・stop）は道ではないので除く
  const path = relation.members.filter((m) => m.type === 'way' && !/platform|stop/.test(m.role)).map((m) =>
    (ways.get(m.ref) ?? []).map((id) => nodes.get(id)).filter((p) => p !== undefined)
  );
  const route = Route.schema.safeParse(Route.stitch(path).map((line) => Route.simplify(line, TOLERANCE_M)));
  if (!route.success) {
    console.error(`${f.id} ${f.name}: 形が取れなかった`);
    continue;
  }
  routes[f.id] = route.data;
  console.log(`${f.id} ${f.name}: 線 ${route.data.length} 本、点 ${route.data.flat().length} 個`);
}

const lines = Object.entries(routes)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([id, route]) => `  '${id}': ${JSON.stringify(route)},`);
writeFileSync(
  new URL('../src/data/place-routes.ts', import.meta.url),
  `// scripts/fetch-routes.ts が作るファイル。手で編集しない。
// 場所の id → バスの路線の形（[緯度, 経度] の列。© OpenStreetMap contributors, ODbL 1.0）
import type { Route } from '../domain/route.ts';

// dprint-ignore
export const PLACE_ROUTES: Readonly<Record<string, Route>> = {
${lines.join('\n')}
};
`,
);
