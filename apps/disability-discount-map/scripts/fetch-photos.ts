// 各場所の写真を Wikimedia Commons から探し、src/data/place-photos.ts に書く。
// OSM の要素に付いている wikimedia_commons（File:…）か、wikidata の項目の画像（P18）を使う。
// 出典を書けば使えるライセンスの写真だけを残し、作者とライセンスも一緒に書く。
// 既に求めた場所は取り直さない（--all で全部取り直す）。
// Overpass が使えないときは、pnpm build:places --elements で書いた要素のタグを使える（--elements <ファイル>）。
// 使い方: pnpm photos [--all] [--elements <ファイル>]
import { readFileSync, writeFileSync } from 'node:fs';

import { PLACE_PHOTOS } from '../src/data/place-photos.ts';
import { RULE_ELEMENTS } from '../src/data/rule-elements.ts';
import { idStatements, OVERPASS_ENDPOINTS } from '../src/domain/overpass.ts';
import { Photo } from '../src/domain/photo.ts';
import { SITE_URL } from '../src/seo/url.ts';

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
/** 一覧と詳細に出す幅（px）。Commons がこの幅の画像を作る */
const WIDTH = 640;
/** 一覧に出す小さい画像の幅（px）。Commons が用意している大きさから選ぶ */
const THUMB_WIDTH = 250;
/** API は 1 回に 50 件まで */
const CHUNK = 50;
const HEADERS = { 'User-Agent': 'disability-discount-map/1.0 (photo fetcher)' };

const snapshotPath = new URL('../public/places.snapshot.json', import.meta.url);
const outPath = new URL('../src/data/place-photos.ts', import.meta.url);
const all = process.argv.includes('--all');
const elementsIndex = process.argv.indexOf('--elements');
const elementsFile = elementsIndex >= 0 ? process.argv[elementsIndex + 1] : undefined;

const isOsmId = (id: string): boolean => /^(node|way|relation)\/\d+$/.test(id);
const chunks = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const snapshotIds = (JSON.parse(readFileSync(snapshotPath, 'utf8')) as { places: { id: string }[] }).places.map((p) =>
  p.id
);
const liveIds: string[] = await (async () => {
  try {
    const res = await fetch(`${SITE_URL}/api/places`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return ((await res.json()) as { places: { id: string }[] }).places.map((p) => p.id);
  } catch (e) {
    console.error(`本番のデータは読めなかった: ${e instanceof Error ? e.message : String(e)}`);
    return [];
  }
})();
type Element = { type: string; id: number; tags?: Record<string, string> };
const given: Element[] | undefined = elementsFile === undefined
  ? undefined
  : (JSON.parse(readFileSync(elementsFile, 'utf8')) as { elements: Element[] }).elements;
const targets = [
  ...new Set([
    ...Object.values(RULE_ELEMENTS).flat(),
    ...snapshotIds,
    ...liveIds,
    ...(given ?? []).map((e) => `${e.type}/${e.id}`),
  ]),
].filter(isOsmId);

const photos: Record<string, Photo> = all ? {} : { ...PLACE_PHOTOS };
const missing = targets.filter((id) => photos[id] === undefined);
console.log(`${targets.length} 件中 ${missing.length} 件を調べる`);

// 1. OSM のタグ
const fetchTags = async (ids: readonly string[]): Promise<Element[]> => {
  const query = `[out:json][timeout:90];(${idStatements(ids).join('')});out tags;`;
  for (let round = 0; round < 3; round++) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(120_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return ((await res.json()) as { elements: Element[] }).elements;
      } catch (e) {
        console.error(`${endpoint}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  throw new Error('Overpass API からタグを取れなかった');
};

/** 場所の id → Commons のファイル名（File: は付けない） */
const files = new Map<string, string>();
/** 場所の id → Wikidata の項目 */
const items = new Map<string, string>();
const missingSet = new Set(missing);
const tagged: Element[] = given !== undefined
  ? given.filter((e) => missingSet.has(`${e.type}/${e.id}`))
  : await (async () => {
    // Overpass に負担をかけないよう、1 つずつ問い合わせる
    const out: Element[] = [];
    for (const part of chunks(missing, 800)) out.push(...(await fetchTags(part)));
    return out;
  })();
{
  for (const el of tagged) {
    const id = `${el.type}/${el.id}`;
    const commons = el.tags?.['wikimedia_commons'];
    const wikidata = el.tags?.['wikidata']?.split(';')[0]?.trim();
    if (commons !== undefined && /^File:/i.test(commons)) files.set(id, commons.replace(/^File:/i, '').trim());
    else if (wikidata !== undefined && /^Q\d+$/.test(wikidata)) items.set(id, wikidata);
  }
}
console.log(`Commons のファイル ${files.size} 件、Wikidata の項目 ${items.size} 件`);

const getJson = async (api: string, params: Record<string, string>): Promise<unknown> => {
  const url = `${api}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`;
  for (let attempt = 0;; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
};

// 2. Wikidata の項目の画像（P18）
type Entities = {
  entities?: Record<string, { claims?: { P18?: { mainsnak?: { datavalue?: { value?: unknown } } }[] } }>;
};
const imageOf = new Map<string, string>();
for (const part of chunks([...new Set(items.values())], CHUNK)) {
  const json = (await getJson(WIKIDATA_API, {
    action: 'wbgetentities',
    ids: part.join('|'),
    props: 'claims',
  })) as Entities;
  for (const [q, entity] of Object.entries(json.entities ?? {})) {
    const value = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (typeof value === 'string') imageOf.set(q, value);
  }
}
for (const [id, q] of items) {
  const file = imageOf.get(q);
  if (file !== undefined) files.set(id, file);
}
console.log(`画像の分かった場所 ${files.size} 件`);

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
