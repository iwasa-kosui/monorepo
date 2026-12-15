/// <reference lib="webworker" />
/**
 * Service Worker。電波の弱い場所や地下でも地図と割引を見られるようにする。
 * - 画面（HTML・JS・CSS・アイコン）はインストールのときに手元に置く
 * - 場所のデータは、つながらないときに前に取ったものを出す
 * - 見たことのある地図のタイルを手元に残す
 * ビルドで dist/sw.js に書き出す（scripts/sw-plugin.ts）。__PRECACHE__ と __VERSION__ はそのときに埋める。
 */
import { FETCHED_AT_HEADER, FROM_CACHE_HEADER, isTileFresh, strategyFor, TILE_MAX_ENTRIES } from './cache-policy.ts';

declare const self: ServiceWorkerGlobalScope;
declare const __PRECACHE__: ReadonlyArray<string>;
declare const __VERSION__: string;

const PRECACHE = `precache-${__VERSION__}`;
const PAGES = 'pages';
const ASSETS = 'assets';
const DATA = 'data';
const TILES = 'tiles';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      // HTTP のキャッシュに残った古いファイルを拾わないよう、取り直す
      await cache.addAll(__PRECACHE__.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('precache-') && name !== PRECACHE) await caches.delete(name);
      }
      // 前の版の JS・CSS は使わないので消す。フォントは版をまたいで同じものを使うので残す
      const assets = await caches.open(ASSETS);
      const current = new Set(__PRECACHE__);
      for (const request of await assets.keys()) {
        const { pathname } = new URL(request.url);
        if (/\.(js|css)$/.test(pathname) && !current.has(pathname)) await assets.delete(request);
      }
      await self.clients.claim();
    })(),
  );
});

const page = async (request: Request): Promise<Response> => {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(PAGES);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { cacheName: PAGES, ignoreSearch: true })
      ?? await caches.match('/', { cacheName: PRECACHE });
    if (cached) return cached;
    throw error;
  }
};

const asset = async (request: Request): Promise<Response> => {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(ASSETS);
    await cache.put(request, response.clone());
  }
  return response;
};

const markFromCache = (response: Response): Response => {
  const headers = new Headers(response.headers);
  headers.set(FROM_CACHE_HEADER, '1');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

const data = async (request: Request): Promise<Response> => {
  const cache = await caches.open(DATA);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
      return response;
    }
    const cached = await cache.match(request);
    return cached ? markFromCache(cached) : response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return markFromCache(cached);
    throw error;
  }
};

/** 上限を超えたら、古く残したものから消す（keys は入れた順に並ぶ） */
const trim = async (cache: Cache, max: number) => {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
};

const tile = async (request: Request): Promise<Response> => {
  const cache = await caches.open(TILES);
  const cached = await cache.match(request);
  if (cached && isTileFresh(cached.headers.get(FETCHED_AT_HEADER), Date.now())) return cached;
  try {
    const response = await fetch(request);
    // 中身の見えないレスポンス（opaque）は容量を多く数えられるので残さない
    if (response.ok && response.type === 'cors') {
      const headers = new Headers(response.headers);
      headers.set(FETCHED_AT_HEADER, String(Date.now()));
      const body = await response.clone().blob();
      await cache.delete(request);
      await cache.put(request, new Response(body, { status: response.status, headers }));
      await trim(cache, TILE_MAX_ENTRIES);
    }
    return response;
  } catch (error) {
    // つながらないときは、古くても残したものを出す
    if (cached) return cached;
    throw error;
  }
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  switch (strategyFor(request, self.location.origin)) {
    case 'page':
      return event.respondWith(page(request));
    case 'asset':
      return event.respondWith(asset(request));
    case 'data':
      return event.respondWith(data(request));
    case 'tile':
      return event.respondWith(tile(request));
    case 'none':
      return;
  }
});
