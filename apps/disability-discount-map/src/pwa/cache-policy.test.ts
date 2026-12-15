import { describe, expect, it } from 'vitest';

import { isTileFresh, precacheFiles, strategyFor, TILE_MAX_AGE_DAYS } from './cache-policy.ts';

const ORIGIN = 'https://disability.kosui.me';
const get = (url: string, mode = 'cors') => ({ url, method: 'GET', mode });

describe('strategyFor', () => {
  it('画面の移動は page', () => {
    expect(strategyFor(get(`${ORIGIN}/?genre=museum`, 'navigate'), ORIGIN)).toBe('page');
    expect(strategyFor(get(`${ORIGIN}/discounts/`, 'navigate'), ORIGIN)).toBe('page');
  });

  it('場所のデータは data', () => {
    expect(strategyFor(get(`${ORIGIN}/api/places`), ORIGIN)).toBe('data');
    expect(strategyFor(get(`${ORIGIN}/places.snapshot.json`), ORIGIN)).toBe('data');
  });

  it('コメントの API は触らない', () => {
    expect(strategyFor(get(`${ORIGIN}/api/comments?place=x`), ORIGIN)).toBe('none');
    expect(strategyFor({ url: `${ORIGIN}/api/comments`, method: 'POST', mode: 'cors' }, ORIGIN)).toBe('none');
  });

  it('ハッシュつきのファイルは asset', () => {
    expect(strategyFor(get(`${ORIGIN}/assets/index-abc.js`), ORIGIN)).toBe('asset');
    expect(strategyFor(get(`${ORIGIN}/assets/noto-sans-jp-0-400-normal-x.woff2`), ORIGIN)).toBe('asset');
  });

  it('OSM のタイルは tile、ほかのサイトは触らない', () => {
    expect(strategyFor(get('https://tile.openstreetmap.org/10/909/403.png'), ORIGIN)).toBe('tile');
    expect(strategyFor(get('https://upload.wikimedia.org/a.jpg'), ORIGIN)).toBe('none');
  });

  it('GET 以外は触らない', () => {
    expect(strategyFor({ url: `${ORIGIN}/`, method: 'POST', mode: 'navigate' }, ORIGIN)).toBe('none');
  });
});

describe('isTileFresh', () => {
  const now = Date.parse('2026-12-15T00:00:00Z');

  it('決めた日数のうちは使う', () => {
    expect(isTileFresh(String(now - 86_400_000), now)).toBe(true);
  });

  it('古いもの・日時の分からないものは取り直す', () => {
    const old = String(now - (TILE_MAX_AGE_DAYS + 1) * 86_400_000);
    expect(isTileFresh(old, now)).toBe(false);
    expect(isTileFresh(null, now)).toBe(false);
    expect(isTileFresh('broken', now)).toBe(false);
  });
});

describe('precacheFiles', () => {
  it('画面、JS・CSS、アイコンを置き、フォントや大きなデータは置かない', () => {
    expect(
      precacheFiles([
        'assets/index-abc.js',
        'assets/index-def.css',
        'assets/noto-sans-jp-0-400-normal-x.woff2',
        'index.html',
        'manifest.webmanifest',
        'icon-192.png',
        'icon-maskable-512.png',
        'apple-touch-icon.png',
        'favicon.svg',
        'og.png',
        'places.snapshot.json',
        'llms-full.txt',
        'sw.js',
      ]),
    ).toEqual([
      '/',
      '/apple-touch-icon.png',
      '/assets/index-abc.js',
      '/assets/index-def.css',
      '/favicon.svg',
      '/icon-192.png',
      '/icon-maskable-512.png',
      '/manifest.webmanifest',
    ]);
  });
});
