/**
 * Service Worker の取り方を決める。sw.ts から使う。
 * ブラウザの API に触れず、入力から結果を決めるだけにする（テストできるように）。
 * sw.ts は画面とは別のファイルにまとめるので、ここからは何も import しない。
 */

/** 地図のタイルの取り先 */
export const TILE_ORIGIN = 'https://tile.openstreetmap.org';

/** Service Worker が手元に残したものを返したとき、レスポンスに付ける印 */
export const FROM_CACHE_HEADER = 'x-sw-cache';

/**
 * - page: 画面の HTML。ネットを先に見て、つながらなければ手元に残したものを出す
 * - asset: ファイル名にハッシュの入った JS・CSS・フォント。中身が変わらないので手元にあればそれを使う
 * - data: 場所のデータ。新しいものを先に取りにいき、つながらなければ前に取ったものを使う
 * - tile: 地図のタイル。手元にあれば使い、古くなったものだけ取り直す
 * - none: Service Worker は触らない（コメントの API、ほかのサイトなど）
 */
export type Strategy = 'page' | 'asset' | 'data' | 'tile' | 'none';

export const strategyFor = (
  request: Readonly<{ url: string; method: string; mode: string }>,
  origin: string,
): Strategy => {
  if (request.method !== 'GET') return 'none';
  const url = new URL(request.url);
  if (url.origin === TILE_ORIGIN) return 'tile';
  if (url.origin !== origin) return 'none';
  if (request.mode === 'navigate') return 'page';
  if (url.pathname === '/api/places' || url.pathname === '/places.snapshot.json') return 'data';
  if (url.pathname.startsWith('/api/')) return 'none';
  if (url.pathname.startsWith('/assets/')) return 'asset';
  return 'none';
};

/** タイルを取り直すまでの日数。OSM のタイルの配信の決まりに合わせ、取り直しすぎないようにする */
export const TILE_MAX_AGE_DAYS = 7;
/** 手元に残すタイルの数の上限。端末の容量を食いすぎないようにする */
export const TILE_MAX_ENTRIES = 600;

/**
 * 手元に残すタイルに付ける、取った時刻（ミリ秒）。
 * よそのサイトのレスポンスでは Date ヘッダーを読めないので、残すときに自分で書く。
 */
export const FETCHED_AT_HEADER = 'x-sw-fetched-at';

/** 手元のタイルがまだ使えるか。取った時刻が分からなければ取り直す */
export const isTileFresh = (fetchedAt: string | null, now: number): boolean => {
  if (fetchedAt === null || !/^\d+$/.test(fetchedAt)) return false;
  return now - Number(fetchedAt) < TILE_MAX_AGE_DAYS * 86_400_000;
};

/** インストールのときに手元に置くファイルを、ビルドの出力から選ぶ。フォントは数が多いので、使ったものだけ後から残す */
export const precacheFiles = (fileNames: ReadonlyArray<string>): ReadonlyArray<string> => [
  '/',
  ...fileNames
    .filter((name) =>
      /^assets\/.+\.(js|css)$/.test(name)
      || /^(manifest\.webmanifest|favicon\.svg|icon-[\w-]+\.png|apple-touch-icon\.png)$/.test(name)
    )
    .map((name) => `/${name}`)
    .sort(),
];
