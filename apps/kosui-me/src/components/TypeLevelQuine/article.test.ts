import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const article = readFileSync(
  join(process.cwd(), 'src/content/posts/2026-11-30-type-level-quine.mdx'),
  'utf8',
);

describe('記事に載せた JavaScript の Quine', () => {
  it('実行すると、自分自身のソースコードを出力する', () => {
    const source = article.match(/```js\n(const data = [\s\S]*?\n)```/)?.[1];
    expect(source).toBeDefined();

    const log = vi.fn();
    new Function('console', source ?? '')({ log });

    // console.log は末尾に改行を付けて出力する。
    expect(log.mock.calls.map(([line]) => `${line}\n`).join('')).toBe(source);
  });
});
