// 各場所の「都道府県市区町村 町名」を国土地理院の逆ジオコーダで求め、src/data/place-areas.ts に書く。
// 住所タグの無い場所も「東京」「立川」などで検索できるようにするため。
// 既に求めた場所は取り直さない。新しいルールを足してスナップショットを作り直したあとに実行する。
// 使い方: pnpm areas
import { readFileSync, writeFileSync } from 'node:fs';

import { PLACE_AREAS } from '../src/data/place-areas.ts';

const REVERSE_URL = 'https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress';
const MUNI_URL = 'https://maps.gsi.go.jp/js/muni.js';
/** 国土地理院のサーバーに負担をかけないよう、1 件ずつ間をあける */
const INTERVAL_MS = 200;

const snapshotPath = new URL('../public/places.snapshot.json', import.meta.url);
const areasPath = new URL('../src/data/place-areas.ts', import.meta.url);

type SnapshotPlace = { id: string; lat: number; lon: number; area?: string };
const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8')) as { fetchedAt: string; places: SnapshotPlace[] };

// muni.js の行: GSI.MUNI_ARRAY["13202"] = '13,東京都,13202,立川市';
const muniText = await (await fetch(MUNI_URL)).text();
const municipalities = new Map<string, string>();
for (const m of muniText.matchAll(/MUNI_ARRAY\["(\d+)"\]\s*=\s*'\d+,([^,]+),\d+,([^']+)'/g)) {
  const [, code, pref, city] = m as unknown as [string, string, string, string];
  municipalities.set(code, `${pref}${city.replace(/\s+/g, '')}`);
}
if (municipalities.size < 1000) throw new Error(`muni.js の読み込みに失敗した（${municipalities.size} 件）`);

const areas: Record<string, string> = { ...PLACE_AREAS };
const missing = snapshot.places.filter((p) => areas[p.id] === undefined);
console.log(`${snapshot.places.length} 件中 ${missing.length} 件を問い合わせる`);

for (const [i, p] of missing.entries()) {
  try {
    const res = await fetch(`${REVERSE_URL}?lat=${p.lat}&lon=${p.lon}`, { signal: AbortSignal.timeout(20_000) });
    const json = (await res.json()) as { results?: { muniCd?: string; lv01Nm?: string } };
    const code = json.results?.muniCd?.replace(/^0+/, '');
    const muni = code === undefined ? undefined : municipalities.get(code);
    // 海外や海上の点は結果が無い
    if (muni !== undefined) {
      const town = json.results?.lv01Nm;
      areas[p.id] = town && town !== '－' ? `${muni} ${town}` : muni;
    }
  } catch (e) {
    console.error(`${p.id}: ${e instanceof Error ? e.message : String(e)}`);
  }
  if ((i + 1) % 50 === 0) console.log(`${i + 1} / ${missing.length}`);
  await new Promise((r) => setTimeout(r, INTERVAL_MS));
}

// 今のスナップショットに無い場所は消す（ファイルが大きくなり続けないように）
const ids = new Set(snapshot.places.map((p) => p.id));
const kept = Object.fromEntries(
  Object.entries(areas).filter(([id]) => ids.has(id)).sort(([a], [b]) => a.localeCompare(b)),
);
writeFileSync(
  areasPath,
  [
    '// scripts/fetch-areas.ts が作るファイル。手で編集しない。',
    '// 場所の id → 「都道府県市区町村 町名」（国土地理院の逆ジオコーダによる）',
    `export const PLACE_AREAS: Readonly<Record<string, string>> = ${JSON.stringify(kept, null, 2)};`,
    '',
  ].join('\n'),
);
snapshot.places = snapshot.places.map((p) => (kept[p.id] === undefined ? p : { ...p, area: kept[p.id] }));
writeFileSync(snapshotPath, JSON.stringify(snapshot) + '\n');
console.log(`${Object.keys(kept).length} 件の地域を書いた`);
