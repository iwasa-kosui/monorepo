// API が使えないときの予備として、public/places.snapshot.json を作り直す。
// pnpm build:places で作った public/places.json を写す。
// 使い方: pnpm build:places <japan-latest.osm.pbf> && pnpm snapshot
import { copyFileSync, existsSync } from 'node:fs';

const built = new URL('../public/places.json', import.meta.url);
const snapshot = new URL('../public/places.snapshot.json', import.meta.url);
if (!existsSync(built)) {
  console.error('public/places.json がない。先に pnpm build:places <japan-latest.osm.pbf> を実行する');
  process.exit(1);
}
copyFileSync(built, snapshot);
console.log(`${snapshot.pathname} を作り直した`);
