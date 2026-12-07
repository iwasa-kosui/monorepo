// 日本全体の OSM のデータ（.osm.pbf）から、地図に出す場所のデータ（public/places.json）を作る。
// Overpass API は止まることが多いので、GitHub Actions で毎日このスクリプトを回し、できたファイルを Worker から返す。
// osmium（osmium-tool）が要る。
// 使い方: pnpm build:places <japan-latest.osm.pbf> [--min <件数>] [--elements <出力先>]
//   --min: できた場所がこの数より少なければ失敗にする（取り出しの失敗で、空に近いデータを配らないため）
//   --elements: 取り出した要素（タグ付き）も書く。pnpm photos --elements で写真を探すのに使う
import { execFileSync } from 'node:child_process';
import { createReadStream, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

import { PLACE_AREAS } from '../src/data/place-areas.ts';
import { PLACE_PHOTOS } from '../src/data/place-photos.ts';
import { candidateTest, extractElements, filterExpressions } from '../src/domain/osm-extract.ts';
import { Place, type PlacesResponse } from '../src/domain/place.ts';
import { RULES } from '../src/domain/rules.ts';

const args = process.argv.slice(2);
const pbf = args.find((a, i) => !a.startsWith('--') && !['--min', '--elements'].includes(args[i - 1] ?? ''));
const minIndex = args.indexOf('--min');
const min = minIndex >= 0 ? Number(args[minIndex + 1]) : 0;
const elementsIndex = args.indexOf('--elements');
const elementsOut = elementsIndex >= 0 ? args[elementsIndex + 1] : undefined;
if (pbf === undefined || !Number.isFinite(min)) {
  console.error('使い方: pnpm build:places <japan-latest.osm.pbf> [--min <件数>]');
  process.exit(2);
}

const outPath = new URL('../public/places.json', import.meta.url);
const work = mkdtempSync(join(tmpdir(), 'places-'));
const osmium = (...a: string[]) =>
  execFileSync('osmium', a, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });

try {
  const started = Date.now();
  const step = (label: string) => console.log(`${label}（${Math.round((Date.now() - started) / 1000)} 秒）`);

  // データの日時。無ければ今の日時にする
  const timestamp = (() => {
    try {
      return osmium('fileinfo', '-g', 'header.option.osmosis_replication_timestamp', pbf).trim()
        || osmium('fileinfo', '-g', 'header.option.timestamp', pbf).trim();
    } catch {
      return '';
    }
  })();
  const fetchedAt = Number.isNaN(Date.parse(timestamp)) ? new Date().toISOString() : new Date(timestamp).toISOString();

  const expressions = join(work, 'filters.txt');
  writeFileSync(expressions, filterExpressions(RULES).join('\n') + '\n');
  const filtered = join(work, 'filtered.osm.pbf');
  osmium('tags-filter', pbf, '--expressions', expressions, '-o', filtered, '--overwrite');
  step('施設とルールの種類の要素に絞った');

  const opl = join(work, 'located.opl');
  osmium('add-locations-to-ways', filtered, '-f', 'opl,add_metadata=false', '-o', opl, '--overwrite');
  step('way に座標を書き込んだ');

  const lines = () => createInterface({ input: createReadStream(opl, 'utf8'), crlfDelay: Infinity });
  const elements = await extractElements(lines, candidateTest(RULES));
  step(`候補の要素 ${elements.length} 件`);
  if (elementsOut !== undefined) writeFileSync(elementsOut, JSON.stringify({ elements }) + '\n');

  const places = Place.withPhotos(
    Place.withAreas(Place.fromOverpassResponse({ elements }, RULES), PLACE_AREAS, RULES),
    PLACE_PHOTOS,
  );
  step(`場所 ${places.length} 件`);
  if (places.length < min) {
    console.error(
      `場所が ${places.length} 件しかない（${min} 件以上のはず）。取り出しに失敗した疑いがあるので書かない`,
    );
    process.exit(1);
  }
  const body: PlacesResponse = { fetchedAt, places };
  writeFileSync(outPath, JSON.stringify(body) + '\n');
  console.log(`${outPath.pathname} に書いた（データの日時 ${fetchedAt}）`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
