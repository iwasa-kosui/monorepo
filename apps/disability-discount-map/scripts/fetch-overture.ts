// Overture Maps の places（最新のリリース）から、日本の場所のうち台帳（ルール）に当たりうるものを取り出す。
// S3 の GeoParquet を DuckDB で直接読むので、全体を落とさずに済む（日本の分で数十秒）。
// 使い方: pnpm overture <出力先.json> [--release 2026-11-18.0]
// できたファイルを pnpm build:places --overture に渡す。
import { DuckDBInstance } from '@duckdb/node-api';
import { writeFileSync } from 'node:fs';

import { FACILITIES } from '../src/data/facilities.ts';
import { Overture, type OverturePlace, OverturePlaceSchema } from '../src/domain/overture.ts';
import { RULES } from '../src/domain/rules.ts';

const BUCKET = 'overturemaps-us-west-2';

const args = process.argv.slice(2);
const out = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--release');
const releaseIndex = args.indexOf('--release');
if (out === undefined) {
  console.error('使い方: pnpm overture <出力先.json> [--release <リリース>]');
  process.exit(2);
}

/** 公開されているリリースのうち、いちばん新しいもの（例: 2026-11-18.0） */
const latestRelease = async (): Promise<string> => {
  const res = await fetch(`https://${BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/`);
  if (!res.ok) throw new Error(`リリースの一覧を取れない: ${res.status}`);
  const releases = [...(await res.text()).matchAll(/<Prefix>release\/([^/<]+)\/<\/Prefix>/g)]
    .map((m) => m[1] as string)
    .sort();
  const latest = releases.at(-1);
  if (latest === undefined) throw new Error('リリースが見つからない');
  return latest;
};

const release = releaseIndex >= 0 ? (args[releaseIndex + 1] as string) : await latestRelease();
if (!/^\d{4}-\d{2}-\d{2}\.\d+$/.test(release)) throw new Error(`リリースの名前がおかしい: ${release}`);
console.log(`Overture のリリース ${release}`);

const started = Date.now();
const instance = await DuckDBInstance.create();
const db = await instance.connect();
await db.run(`INSTALL httpfs; LOAD httpfs; SET s3_region = 'us-west-2';`);
// 公開のバケットなので、鍵を持たずに読む（環境の AWS の鍵があると、それで読みにいって拒まれる）
await db.run(`CREATE OR REPLACE SECRET overture (TYPE s3, PROVIDER config, REGION 'us-west-2');`);

// 日本のあたりの範囲で、名前があり、閉業していないもの。韓国なども範囲に入るので、国が日本か不明のものに絞る
const result = await db.stream(`
  SELECT id, names.primary AS name, brand.names.primary AS brand, basic_category AS category, confidence,
         (bbox.ymin + bbox.ymax) / 2 AS lat, (bbox.xmin + bbox.xmax) / 2 AS lon,
         websites[1] AS website, phones[1] AS phone, addresses[1].freeform AS address, addresses[1].region AS region
  FROM read_parquet('s3://${BUCKET}/release/${release}/theme=places/type=place/*', hive_partitioning = 1)
  WHERE bbox.xmin BETWEEN 122 AND 154 AND bbox.ymin BETWEEN 20 AND 46
    AND (addresses[1].country = 'JP' OR addresses[1].country IS NULL)
    AND names.primary IS NOT NULL
    AND operating_status IS DISTINCT FROM 'permanently_closed'
`);

const test = Overture.candidateTest(
  RULES,
  FACILITIES.map((f) => ({ names: [f.name], lat: f.lat, lon: f.lon })),
);
const kept: OverturePlace[] = [];
let read = 0;
for await (const rows of result.yieldRowObjectJson()) {
  for (const row of rows) {
    read++;
    const clean = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && v !== ''));
    const parsed = OverturePlaceSchema.safeParse(clean);
    if (!parsed.success) continue;
    const o = parsed.data;
    if (test(o)) kept.push(o);
  }
}
kept.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(out, JSON.stringify({ release, places: kept }) + '\n');
console.log(
  `${read} 件のうち ${kept.length} 件を ${out} に書いた（${Math.round((Date.now() - started) / 1000)} 秒）`,
);
