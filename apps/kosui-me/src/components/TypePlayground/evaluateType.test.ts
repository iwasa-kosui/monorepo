import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import typescript from 'typescript';
import { describe, expect, it } from 'vitest';

import { createTypeEvaluator } from './evaluateType';

const libDirectory = dirname(createRequire(import.meta.url).resolve('typescript'));
const libFiles = new Map(
  readdirSync(libDirectory)
    .filter((name) => /^lib\.(es5|decorators|decorators\.legacy)\.d\.ts$/.test(name))
    .map((name): [string, string] => [`/${name}`, readFileSync(join(libDirectory, name), 'utf8')]),
);
const evaluate = createTypeEvaluator(typescript, libFiles);

const postsDirectory = join(process.cwd(), 'src/content/posts');
const quine = readFileSync(join(postsDirectory, '2026-11-30-type-level-quine.quine.ts.txt'), 'utf8');

describe('createTypeEvaluator', () => {
  it('文字列リテラル型の値を、引用符やエスケープを付けずに返す', () => {
    expect(evaluate('type Q = `a"${"b"}\\\\`;', 'Q')).toEqual({
      result: { kind: 'string', value: 'a"b\\' },
      problems: [],
    });
  });

  it('文字列リテラル型以外は、省略せずに表示した文字列を返す', () => {
    expect(evaluate('type Q = { readonly a: 1 } | [2, "x"];', 'Q').result).toEqual({
      kind: 'other',
      text: '{ readonly a: 1; } | [2, "x"]',
    });
  });

  it('指定した名前の型エイリアスがなければ missing を返す', () => {
    expect(evaluate('type R = 1;', 'Q').result).toEqual({ kind: 'missing' });
  });

  it('型エラーの位置とメッセージを返す', () => {
    const { problems } = evaluate('type Q = "a";\nconst x: Q = "b";', 'Q');
    expect(problems).toEqual([
      { line: 2, column: 7, message: 'Type \'"b"\' is not assignable to type \'"a"\'.' },
    ]);
  });

  it('lib.es5.d.ts の型を使える', () => {
    expect(evaluate('type Q = Uppercase<"quine">;', 'Q')).toEqual({
      result: { kind: 'string', value: 'QUINE' },
      problems: [],
    });
  });

  it('続けて評価しても、前のソースコードの結果を引きずらない', () => {
    expect(evaluate('type Q = "first";', 'Q').result).toEqual({ kind: 'string', value: 'first' });
    expect(evaluate('type Q = "second";', 'Q').result).toEqual({ kind: 'string', value: 'second' });
  });
});

const relayTypescript = readFileSync(join(postsDirectory, '2026-11-30-type-level-quine.relay.ts.txt'), 'utf8');
const relayJavascript = readFileSync(join(postsDirectory, '2026-11-30-type-level-quine.relay.js.txt'), 'utf8');

describe('記事の、型と値を往復するクワイン', () => {
  it('型 Q を評価すると、JavaScript のプログラムになる', () => {
    expect(evaluate(relayTypescript, 'Q')).toEqual({
      result: { kind: 'string', value: relayJavascript },
      problems: [],
    });
  });

  it('その JavaScript を実行すると、元の TypeScript のソースコードを出力する', () => {
    const lines: string[] = [];
    new Function('console', relayJavascript)({ log: (line: string) => lines.push(line) });
    // console.log は末尾に改行を付けて出力する。
    expect(lines.map((line) => `${line}\n`).join('')).toBe(relayTypescript);
  });

  it('2 つは異なるプログラムである', () => {
    expect(relayTypescript).not.toBe(relayJavascript);
  });

  it('記事に書いたバイト数と一致する', () => {
    expect(Buffer.byteLength(quine)).toBe(168);
    expect(Buffer.byteLength(relayTypescript)).toBe(314);
    expect(Buffer.byteLength(relayJavascript)).toBe(269);
  });
});

describe('記事のクワイン', () => {
  it('型 Q の評価結果が、ファイルの内容と一致する', () => {
    expect(evaluate(quine, 'Q')).toEqual({ result: { kind: 'string', value: quine }, problems: [] });
  });

  it('末尾に改行を足すと一致しない', () => {
    const source = `${quine}\n`;
    const result = evaluate(source, 'Q').result;
    expect(result).toEqual({ kind: 'string', value: quine });
    expect(result).not.toEqual({ kind: 'string', value: source });
  });

  it('記事のコードブロックと同じ内容である', () => {
    const article = readFileSync(join(postsDirectory, '2026-11-30-type-level-quine.mdx'), 'utf8');
    expect(article.match(/```ts\n([\s\S]*?)\n```/)?.[1]).toBe(quine);
  });
});
