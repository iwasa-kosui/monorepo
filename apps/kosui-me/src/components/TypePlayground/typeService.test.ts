import typescript from 'typescript';
import { describe, expect, it } from 'vitest';

import { nodeBaseFiles, readPostFile } from './testSupport';
import { createTypeService } from './typeService';
import { typeTestFor } from './virtualModules';

const service = createTypeService(typescript, nodeBaseFiles());
const valueOf = (source: string, typeName = 'Q') => {
  service.setFiles({ 'playground.ts': source });
  return { result: service.typeValue('playground.ts', typeName), problems: service.problems('playground.ts') };
};
const runTests = (source: string, testSource = typeTestFor('quine.ts', 'Q', source)) => {
  service.setFiles({ 'quine.ts': source, 'quine.test-d.ts': testSource });
  return service.runTypeTests('quine.test-d.ts');
};

const quine = readPostFile('quine.ts.txt');
const relayTypescript = readPostFile('relay.ts.txt');
const relayJavascript = readPostFile('relay.js.txt');

describe('nodeBaseFiles', () => {
  it('worker が同梱するのと同じ、expect-type の 5 つの型定義を含む', () => {
    const names = [...nodeBaseFiles().keys()].filter((path) => path.startsWith('/node_modules/expect-type/dist/'));
    expect(names.map((path) => path.slice(path.lastIndexOf('/') + 1)).sort()).toEqual([
      'branding.d.ts',
      'index.d.ts',
      'messages.d.ts',
      'overloads.d.ts',
      'utils.d.ts',
    ]);
  });
});

describe('typeValue', () => {
  it('文字列リテラル型の値を、引用符やエスケープを付けずに返す', () => {
    expect(valueOf('type Q = `a"${"b"}\\\\`;')).toEqual({ result: { kind: 'string', value: 'a"b\\' }, problems: [] });
  });

  it('文字列リテラル型以外は、省略せずに表示した文字列を返す', () => {
    expect(valueOf('type Q = { readonly a: 1 } | [2, "x"];').result).toEqual({
      kind: 'other',
      text: '{ readonly a: 1; } | [2, "x"]',
    });
  });

  it('指定した名前の型エイリアスがなければ missing を返す', () => {
    expect(valueOf('type R = 1;').result).toEqual({ kind: 'missing' });
  });

  it('lib.es5.d.ts の型を使える', () => {
    expect(valueOf('type Q = Uppercase<"quine">;').result).toEqual({ kind: 'string', value: 'QUINE' });
  });

  it('続けて評価しても、前のソースコードの結果を引きずらない', () => {
    expect(valueOf('type Q = "first";').result).toEqual({ kind: 'string', value: 'first' });
    expect(valueOf('type Q = "second";').result).toEqual({ kind: 'string', value: 'second' });
  });
});

describe('problems', () => {
  it('型エラーの位置とメッセージを返す', () => {
    const source = 'type Q = "a";\nconst x: Q = "b";';
    expect(valueOf(source).problems).toEqual([
      {
        file: 'playground.ts',
        from: source.indexOf('x'),
        to: source.indexOf('x') + 1,
        line: 2,
        column: 7,
        message: 'Type \'"b"\' is not assignable to type \'"a"\'.',
      },
    ]);
  });
});

describe('quickInfo', () => {
  it('型エイリアスの位置で、評価結果を含む情報を返す', () => {
    service.setFiles({ 'playground.ts': 'type Q = `a${"b"}`;' });
    expect(service.quickInfo('playground.ts', 5)).toEqual({ from: 5, to: 6, text: 'type Q = "ab"' });
  });
});

describe('runTypeTests', () => {
  it('記事の Quine は、ソースコードと一致するというテストに成功する', () => {
    expect(runTests(quine)).toEqual({
      tests: [{ name: '型 Q は、quine.ts のソースコードと一致する', line: 6, errors: [] }],
      otherProblems: [],
    });
  });

  it('ソースコードを書き換えると、テストが失敗する', () => {
    const { tests, otherProblems } = runTests(quine.replace('type Q=', 'type Q= '));
    expect(otherProblems).toEqual([]);
    expect(tests).toHaveLength(1);
    expect(tests[0]?.errors).toHaveLength(1);
    expect(tests[0]?.errors[0]).toMatchObject({ file: 'quine.test-d.ts', line: 7 });
    expect(tests[0]?.errors[0]?.message).toContain('does not satisfy the constraint');
  });

  it('テストの外の問題と、ほかのファイルの問題は、テストの失敗にしない', () => {
    const { tests, otherProblems } = runTests(
      'type Q = Missing;',
      'import { test } from "vitest";\nconst x: number = "a";\ntest("何も確かめない", () => {});\n',
    );
    expect(tests).toEqual([{ name: '何も確かめない', line: 3, errors: [] }]);
    expect(otherProblems.map((problem) => [problem.file, problem.line])).toEqual([
      ['quine.ts', 1],
      ['quine.test-d.ts', 2],
    ]);
  });
});

describe('runTypeTests の結果の安定性', () => {
  const broken = `${quine}x`;
  const summarize = (run: ReturnType<typeof runTests>) => ({
    failed: run.tests.filter((test) => test.errors.length > 0).length,
    other: run.otherProblems.map((problem) => [problem.file, problem.message]),
  });
  const expected = { failed: 1, other: [['quine.ts', 'Cannot find name \'neverx\'.']] };

  it('ソースコードに型エラーがあるときは、テストの失敗と、その型エラーを報告する', () => {
    expect(summarize(runTests(broken))).toEqual(expected);
  });

  it('先に別の問い合わせをしていても、同じ結果になる', () => {
    service.setFiles({ 'quine.ts': broken, 'quine.test-d.ts': typeTestFor('quine.ts', 'Q', broken) });
    service.quickInfo('quine.ts', broken.indexOf('Q'));
    service.problems('quine.ts');
    service.quickInfo('quine.test-d.ts', typeTestFor('quine.ts', 'Q', broken).indexOf('<Q>') + 1);
    expect(summarize(runTests(broken))).toEqual(expected);
  });

  it('型エラーのない書き換えは、テストの失敗になる', () => {
    expect(summarize(runTests(quine.replace('type Q=', 'type Q= ')))).toEqual({ failed: 1, other: [] });
  });
});

describe('記事の Quine', () => {
  it('型 Q の評価結果が、ファイルの内容と一致する', () => {
    expect(valueOf(quine)).toEqual({ result: { kind: 'string', value: quine }, problems: [] });
  });

  it('末尾に改行を足すと一致しない', () => {
    const source = `${quine}\n`;
    expect(valueOf(source).result).toEqual({ kind: 'string', value: quine });
  });

  it('記事のコードブロックと同じ内容である', () => {
    expect(readPostFile('mdx').match(/```ts\n([\s\S]*?)\n```/)?.[1]).toBe(quine);
  });
});

describe('記事の、型と値を往復する Quine', () => {
  it('型 Q を評価すると、JavaScript のプログラムになる', () => {
    expect(valueOf(relayTypescript)).toEqual({ result: { kind: 'string', value: relayJavascript }, problems: [] });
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

  it('ファイルの大きさは、図に表示するバイト数と一致する', () => {
    expect(Buffer.byteLength(quine)).toBe(168);
    expect(Buffer.byteLength(relayTypescript)).toBe(314);
    expect(Buffer.byteLength(relayJavascript)).toBe(269);
  });
});
