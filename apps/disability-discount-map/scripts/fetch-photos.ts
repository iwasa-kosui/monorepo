// 各場所の写真を Wikimedia Commons から探し、src/data/place-photos.ts に書く。
// 1. 台帳の施設に Wikidata の項目があれば、その画像（P18）を使う
// 2. 無ければ、施設の名前で Wikidata を探し、名前が同じで、その場所の近く（1.5km 以内）に座標のある項目の画像を使う
// 出典を書けば使えるライセンスの写真だけを残し、作者とライセンスも一緒に書く。
// チェーンの店は探さない。既に求めた場所は取り直さない（--all で全部取り直す）。
// 場所は pnpm build:places で作った public/places.json から読む（無ければ本番の API から）。
// 使い方: pnpm photos [--all]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { FACILITIES } from '../src/data/facilities.ts';
import { PLACE_PHOTOS } from '../src/data/place-photos.ts';
import { Photo } from '../src/domain/photo.ts';
import { parseEntity, pickNearby, sameName, type WikidataEntity } from '../src/domain/wikidata.ts';
import { SITE_URL } from '../src/seo/url.ts';

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
/** 一覧と詳細に出す幅（px）。Commons がこの幅の画像を作る */
const WIDTH = 640;
/** 一覧に出す小さい画像の幅（px）。Commons が用意している大きさから選ぶ */
const THUMB_WIDTH = 250;
/** API は 1 回に 50 件まで */
const CHUNK = 50;
/** 名前で探すとき、1 回ごとに空ける間（Wikidata に負担をかけないため） */
const SEARCH_INTERVAL_MS = 500;
const HEADERS = { 'User-Agent': `disability-discount-map/1.0 (${SITE_URL}; photo fetcher)` };

/**
 * Wikidata の項目の画像が、その施設を写していない場所（確かめて外したもの）。取り直しても付けない
 */
const SKIP = new Set([
  'node/1745162765', // マクセル アクアパーク品川: 映画の記者会見の写真
  'node/6552147004', // 日産ウォーターパーク: 隣の日産スタジアムの写真
  'way/463211300', // 秋田市民俗芸能伝承館: 隣の赤れんが郷土館の写真
  'node/4149368916', // とちぎ花センター: 花の接写
  'way/235965757', // とちぎ花センター: 花の接写
]);

const outPath = new URL('../src/data/place-photos.ts', import.meta.url);
const builtPath = new URL('../public/places.json', import.meta.url);
const all = process.argv.includes('--all');

const chunks = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const getJson = async (api: string, params: Record<string, string>): Promise<unknown> => {
  const url = `${api}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`;
  for (let attempt = 0;; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30_000) });
      // 回数の制限に当たったら、言われた時間（無ければ長めに）待ってやり直す
      if (res.status === 429 && attempt < 8) {
        const wait = Number(res.headers.get('retry-after')) || 30 * (attempt + 1);
        console.error(`回数の制限に当たったので ${wait} 秒待つ`);
        await sleep(wait * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(2000 * (attempt + 1));
    }
  }
};

type Target = { id: string; name: string; lat: number; lon: number; hasName?: boolean; chain?: boolean };
const places: Target[] = existsSync(builtPath)
  ? (JSON.parse(readFileSync(builtPath, 'utf8')) as { places: Target[] }).places
  : await (async () => {
    const res = await fetch(`${SITE_URL}/api/places`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`本番のデータを読めない: HTTP ${res.status}`);
    return ((await res.json()) as { places: Target[] }).places;
  })();

const photos: Record<string, Photo> = all ? {} : { ...PLACE_PHOTOS };
const wanted = places.filter((p) =>
  photos[p.id] === undefined && !SKIP.has(p.id) && p.chain !== true && p.hasName !== false
  && !p.id.startsWith('overture/') && !p.id.startsWith('submission/')
);

/** 場所の id → Commons のファイル名（File: は付けない） */
const files = new Map<string, string>();

type Entities = { entities?: Record<string, { claims?: Parameters<typeof parseEntity>[1] }> };
const getEntities = async (ids: readonly string[]): Promise<Map<string, WikidataEntity>> => {
  const out = new Map<string, WikidataEntity>();
  for (const part of chunks([...new Set(ids)], CHUNK)) {
    const json =
      (await getJson(WIKIDATA_API, { action: 'wbgetentities', ids: part.join('|'), props: 'claims' })) as Entities;
    for (const [q, entity] of Object.entries(json.entities ?? {})) out.set(q, parseEntity(q, entity.claims));
  }
  return out;
};

// 1. 台帳の施設の Wikidata の項目
const wikidataOf = new Map(FACILITIES.flatMap((f) => (f.wikidata === undefined ? [] : [[f.id, f.wikidata] as const])));
const known = wanted.filter((p) => wikidataOf.has(p.id));
const knownEntities = await getEntities(known.map((p) => wikidataOf.get(p.id) as string));
for (const p of known) {
  const image = knownEntities.get(wikidataOf.get(p.id) as string)?.image;
  if (image !== undefined) files.set(p.id, image);
}
console.log(`台帳の Wikidata の項目から ${files.size} 件（${known.length} 件中）`);

// 2. 名前で探す
const unknown = wanted.filter((p) => !wikidataOf.has(p.id));
type Search = { search?: { id: string; label?: string; match?: { text?: string } }[] };
const candidates = new Map<string, string[]>();
for (const p of unknown) {
  const json = (await getJson(WIKIDATA_API, {
    action: 'wbsearchentities',
    search: p.name,
    language: 'ja',
    uselang: 'ja',
    type: 'item',
    limit: '5',
  })) as Search;
  candidates.set(p.id, (json.search ?? []).filter((r) => sameName(p.name, r)).map((r) => r.id));
  await sleep(SEARCH_INTERVAL_MS);
}
const found = await getEntities([...candidates.values()].flat());
let byName = 0;
for (const p of unknown) {
  const picked = pickNearby(p, (candidates.get(p.id) ?? []).flatMap((q) => found.get(q) ?? []));
  if (picked?.image === undefined) continue;
  files.set(p.id, picked.image);
  byName++;
}
console.log(`名前で探して ${byName} 件（${unknown.length} 件中）`);

// 3. Commons の画像の情報（幅を抑えた URL・作者・ライセンス）
type ImageInfo = {
  thumburl?: string;
  thumbwidth?: number;
  thumbheight?: number;
  descriptionurl?: string;
  extmetadata?: Record<string, { value?: string }>;
};
type Pages = {
  query?: {
    normalized?: { from: string; to: string }[];
    pages?: Record<string, { title: string; imageinfo?: ImageInfo[] }>;
  };
};
const infoOf = new Map<string, Photo>();
const titleKey = (title: string): string => title.replace(/^File:/i, '').replaceAll('_', ' ');
const imageInfo = async (part: readonly string[], width: number): Promise<Pages> =>
  (await getJson(COMMONS_API, {
    action: 'query',
    titles: part.map((f) => `File:${f}`).join('|'),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: String(width),
    iiextmetadatafilter: 'Artist|LicenseShortName',
  })) as Pages;
for (const part of chunks([...new Set(files.values())], CHUNK)) {
  const json = await imageInfo(part, WIDTH);
  const thumbs = new Map(
    Object.values((await imageInfo(part, THUMB_WIDTH)).query?.pages ?? {}).map((
      p,
    ) => [p.title, p.imageinfo?.[0]?.thumburl]),
  );
  for (const page of Object.values(json.query?.pages ?? {})) {
    const info = page.imageinfo?.[0];
    const license = info?.extmetadata?.['LicenseShortName']?.value ?? '';
    const author = Photo.cleanAuthor(info?.extmetadata?.['Artist']?.value ?? '');
    if (!Photo.isAllowedLicense(license)) continue;
    const parsed = Photo.schema.safeParse({
      url: info?.thumburl,
      thumb: thumbs.get(page.title),
      width: info?.thumbwidth,
      height: info?.thumbheight,
      page: info?.descriptionurl,
      // パブリックドメインで作者の分からないものは、出どころだけを書く
      author: author === '' ? 'Wikimedia Commons' : author,
      license,
    });
    if (parsed.success) infoOf.set(titleKey(page.title), parsed.data);
  }
}

let added = 0;
for (const [id, file] of files) {
  const photo = infoOf.get(titleKey(file));
  if (photo === undefined) continue;
  photos[id] = photo;
  added++;
}

const sorted = Object.fromEntries(Object.entries(photos).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
writeFileSync(
  outPath,
  [
    '// scripts/fetch-photos.ts が作るファイル。手で編集しない。',
    '// 場所の id → Wikimedia Commons の写真（作者とライセンスを写真のそばに出す）',
    'import type { Photo } from \'../domain/photo.ts\';',
    '',
    `export const PLACE_PHOTOS: Readonly<Record<string, Photo>> = ${JSON.stringify(sorted, null, 2)};`,
    '',
  ].join('\n'),
);
console.log(`${added} 件の写真を足した（全部で ${Object.keys(sorted).length} 件）`);
