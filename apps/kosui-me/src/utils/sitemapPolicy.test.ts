import { describe, expect, it } from 'vitest';

import { isSitemapPage } from './sitemapPolicy';

const options = { noindexPostPaths: new Set(['/posts/2026/03/04/how-to-kill-the-code-review']) };
const url = (path: string) => `https://kosui.me${path}`;

describe('isSitemapPage', () => {
  it.each([
    '/',
    '/aboutme',
    '/talks',
    '/talks/2026/tskaigi',
    '/themes/architecture',
    '/posts/2026/03/03/service-based-architecture',
    '/books/animal-clinic',
  ])('検索結果に出したいページ %s を載せる', (path) => {
    expect(isSitemapPage(url(path), options)).toBe(true);
  });

  it.each([
    '/posts',
    '/posts/',
    '/tags',
    '/tags/SRE',
    `/tags/${encodeURI('アーキテクチャ')}`,
    '/privacy',
    '/rirekisho',
    '/resume',
    '/reports',
    '/reports/2026/a',
    '/posts/2026/03/03/service-based-architecture.md',
    '/posts/2026/03/04/how-to-kill-the-code-review',
  ])('リダイレクト・noindex・クロール禁止・Markdown のページ %s を載せない', (path) => {
    expect(isSitemapPage(url(path), options)).toBe(false);
  });
});
