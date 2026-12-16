import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { getAllThemes } from '../config/themes';
import { readPostFrontmatters } from './postFrontmatters';
import { listPostLastmods } from './postLastmods';

const root = process.cwd();
const posts = readPostFrontmatters(join(root, 'src/content/posts'));
const isListed = (data: Readonly<Record<string, unknown>>) => data.private !== true && data.draft !== true;
const listedBySlug = new Map(
  posts.filter(({ data }) => isListed(data)).map(({ data }) => [data.slug as string, data]),
);

describe('記事同士の関連リンク（frontmatter の related）', () => {
  const withRelated = posts.filter(({ data }) => Array.isArray(data.related));

  it.each(withRelated.map(({ file, data }) => [file.split('/').pop(), data] as const))(
    '%s の related は、公開中の別の記事の slug だけを指す',
    (_, data) => {
      for (const slug of data.related as unknown[]) {
        expect(typeof slug).toBe('string');
        expect(slug).not.toBe(data.slug);
        expect(listedBySlug.has(slug as string), `${String(slug)} は公開中の記事にない`).toBe(true);
      }
    },
  );
});

describe('テーマページで案内する記事（featured）', () => {
  it.each(getAllThemes().map((theme) => [theme.slug, theme] as const))(
    '%s の featured は、そのテーマに属する公開中の記事を指す',
    (themeSlug, theme) => {
      expect(theme.featured.length).toBeGreaterThan(0);
      for (const slug of theme.featured) {
        const data = listedBySlug.get(slug);
        expect(data, `${slug} は公開中の記事にない`).toBeDefined();
        expect(data?.themes).toContain(themeSlug);
      }
    },
  );
});

describe('サイトマップの lastmod', () => {
  it('公開後に本文を直した記事では、updatedDate を lastmod に使う', () => {
    const lastmods = listPostLastmods(join(root, 'src/content/posts'));

    // 公開当日の 23:10 に本文を直している
    expect(lastmods.get('/posts/2026/05/31/important-for-platform-team')).toBe('2026-05-31T14:10:01.000Z');
  });
});

describe('/about と /aboutme', () => {
  const redirects = readFileSync(join(root, 'public/_redirects'), 'utf-8').split('\n');

  it('/about のページは作らず、/about への要求はすべて /aboutme へ 301 で寄せる', () => {
    expect(existsSync(join(root, 'src/pages/about.astro'))).toBe(false);
    expect(redirects).toEqual(
      expect.arrayContaining(['/about /aboutme 301', '/about/ /aboutme 301', '/about.html /aboutme 301']),
    );
  });

  it('旧タグページは、トップページとテーマページへ 301 で寄せる', () => {
    expect(redirects).toEqual(
      expect.arrayContaining([
        '/tags / 301',
        '/tags/TypeScript /themes/typescript 301',
        '/tags/SRE /themes/sre 301',
        `/tags/${encodeURI('アーキテクチャ')} /themes/architecture 301`,
        `/tags/${encodeURI('チームプラクティス')} /themes/team 301`,
      ]),
    );
  });
});
