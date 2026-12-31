import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { splitSource } from '../../shared/content.ts';
import { normalize, openBody, saveBody } from './document.ts';
import { stringifyBlock } from './stringify.ts';

const contentDir = join(import.meta.dirname, '../../../kosui-me/src/content');
const articles = ['posts', 'reports', 'resume'].flatMap((collection) =>
  readdirSync(join(contentDir, collection))
    .filter((file) => file.endsWith('.mdx'))
    .map((file) =>
      [`${collection}/${file}`, splitSource(readFileSync(join(contentDir, collection, file), 'utf-8')).body] as const
    )
);

describe('公開済みのすべての記事', () => {
  it.each(articles)('%s は、編集しなければ 1 文字も変わらない', (_, body) => {
    const { doc, original } = openBody(body);
    expect(saveBody(doc, original)).toBe(body);
  });

  it.each(articles)('%s のどのブロックも、書き直して読み直すと同じ内容になる', (_, body) => {
    for (const block of openBody(body).doc.content ?? []) {
      const source = stringifyBlock(block);
      expect(openBody(source).doc.content, source).toEqual([block]);
    }
  });
});

const roundTrip = (source: string): string => (openBody(source).doc.content ?? []).map(stringifyBlock).join('\n\n');
const paragraph = (...content: object[]) => normalize({ type: 'paragraph', content });
const text = (value: string, ...marks: string[]) => ({
  type: 'text',
  text: value,
  marks: marks.map((type) => ({ type })),
});

describe('stringifyBlock', () => {
  it('括弧に接する太字は、太字と認識されるようタグで書く', () => {
    const block = paragraph(text('これは'), text('「重要」', 'bold'), text('です'));
    const source = stringifyBlock(block);
    expect(source).toBe('これは<strong>「重要」</strong>です');
    expect(openBody(source).doc.content).toEqual([block]);
  });

  it('括弧に接しない太字は、記号で書く', () => {
    expect(stringifyBlock(paragraph(text('これは'), text('重要', 'bold'), text('です')))).toBe('これは**重要**です');
  });

  it('太字の端の空白を外へ出す', () => {
    expect(stringifyBlock(paragraph(text('a'), text(' b ', 'bold'), text('c')))).toBe('a **b** c');
  });

  it.each([
    'import は予約語です',
    '{braces} と <Tag> と `code`',
    '# 見出しではない',
    '1. 箇条書きではない',
    '- 箇条書きではない',
    'a * b * c _d_ ~~e~~ [f](g)',
    '| a | b |',
    'https://example.com/a_b_c を見る',
  ])('記号を含む文字列 %s を、文字のまま保つ', (value) => {
    const block = paragraph({ type: 'text', text: value });
    const [reopened, ...rest] = openBody(stringifyBlock(block)).doc.content ?? [];
    expect(rest).toEqual([]);
    expect(reopened?.type).toBe('paragraph');
    expect(reopened?.content?.map((node) => node.text).join('')).toBe(value);
  });

  it.each([
    '- [ ] a\n- [x] b',
    '- a\n  - b\n    1. c',
    '> 引用\n>\n> - a',
    '| a | b |\n| :- | -: |\n| `x \\| y` | <br /> |',
    '**[`code`](https://example.com)** と ~~*x*~~',
    '```ts title="a.ts"\nconst a = 1;\n```',
    '````markdown\n```ts\n```\n````',
    '![代替](/images/a.png)',
    '<Figure name="foo" />',
    '脚注[^1]',
  ])('%s を書き直しても、同じ内容になる', (source) => {
    expect(openBody(roundTrip(source)).doc).toEqual(openBody(source).doc);
  });
});

describe('saveBody', () => {
  const body = '\n段落 1\n\n* 記号の違う\n* 箇条書き\n\n\n段落 2\n';

  it('変えたブロックだけを書き直す', () => {
    const { doc, original } = openBody(body);
    const content = [...(doc.content ?? [])];
    content[0] = paragraph(text('変えた段落'));
    expect(saveBody({ ...doc, content }, original)).toBe('\n変えた段落\n\n* 記号の違う\n* 箇条書き\n\n\n段落 2\n');
  });

  it('ブロックの追加・削除・末尾の空の段落を扱う', () => {
    const { doc, original } = openBody(body);
    const [first, list, last] = doc.content ?? [];
    const content = [first, paragraph(text('追加')), last, { type: 'paragraph' }].filter((b) => b !== undefined);
    expect(list?.type).toBe('bulletList');
    expect(saveBody({ ...doc, content }, original)).toBe('\n段落 1\n\n追加\n\n段落 2\n');
  });

  it('隣り合う同じ種類の箇条書きを 1 つにまとめる', () => {
    const { original } = openBody('');
    const item = (value: string) => ({
      type: 'bulletList',
      content: [{ type: 'listItem', content: [paragraph(text(value))] }],
    });
    expect(saveBody({ type: 'doc', content: [item('a'), item('b')] }, original)).toBe('\n- a\n- b\n');
  });
});
