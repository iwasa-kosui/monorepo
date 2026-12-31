import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  type Collection,
  ContentPathSchema,
  joinSource,
  pathForSlug,
  readMeta,
  slugFor,
  splitSource,
  toJst,
  updateFrontmatter,
  validateMeta,
} from './content.ts';

const contentDir = join(import.meta.dirname, '../../kosui-me/src/content');
const files = (['posts', 'reports', 'resume'] as const).flatMap((collection) =>
  readdirSync(join(contentDir, collection)).filter((f) => f.endsWith('.mdx'))
    .map((
      f,
    ): readonly [Collection, string, string] => [collection, f, readFileSync(join(contentDir, collection, f), 'utf-8')])
);

describe('公開済みの記事の frontmatter', () => {
  it.each(files)('%s/%s を検証でき、分けてつなぐと元に戻る', (collection, _, source) => {
    const parts = splitSource(source);
    expect(joinSource(parts)).toBe(source);
    expect(validateMeta(collection, readMeta(parts.frontmatter))).toEqual([]);
    expect(updateFrontmatter(parts.frontmatter, readMeta(parts.frontmatter))).toBe(parts.frontmatter);
  });

  it.each(files)('%s/%s の説明だけを変えると、ほかの行は変わらない', (_, __, source) => {
    const { frontmatter } = splitSource(source);
    const others = (yaml: string) => yaml.split('\n').filter((line) => !line.startsWith('description:'));
    const updated = updateFrontmatter(frontmatter, { description: '新しい: 説明' });
    expect(readMeta(updated).description).toBe('新しい: 説明');
    expect(others(updated)).toEqual(others(frontmatter));
  });
});

describe('updateFrontmatter', () => {
  it('空の frontmatter に、既存の記事と同じ書き方で書く', () => {
    expect(
      updateFrontmatter('', {
        title: 'A',
        ogTitle: 'A\nB',
        themes: ['typescript', 'sre'],
        related: ['x'],
        private: true,
      }),
    )
      .toBe('title: "A"\nogTitle: "A\\nB"\nthemes: ["typescript", "sre"]\nrelated:\n  - "x"\nprivate: true\n');
  });

  it('undefined の項目を消す', () => {
    expect(updateFrontmatter('title: "A"\nimage: "b"\n', { image: undefined })).toBe('title: "A"\n');
  });
});

describe('slug とファイル名', () => {
  it('slug からファイル名を決める', () => {
    const slug = slugFor('posts', '2026-01-02T03:04:05+09:00', 'foo');
    expect(slug).toBe('posts/2026/01/02/foo');
    expect(pathForSlug('posts', slug)).toBe('apps/kosui-me/src/content/posts/2026-01-02-foo.mdx');
    expect(pathForSlug('reports', slugFor('reports', '2026-01-02', 'bar'))).toBe(
      'apps/kosui-me/src/content/reports/2026-01-02-bar.mdx',
    );
  });

  it('記事以外のファイルを受け付けない', () => {
    for (
      const path of [
        'package.json',
        'apps/kosui-me/src/content/posts/../../../a.mdx',
        'apps/kosui-me/src/content/posts/a.ts',
      ]
    ) {
      expect(ContentPathSchema.safeParse(path).success).toBe(false);
    }
  });
});

it('toJst は日本時間で書く', () => {
  expect(toJst(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01T00:00:00+09:00');
});
