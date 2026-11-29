import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { decompose } from './decompose';

const read = (name: string): string =>
  readFileSync(join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.${name}`), 'utf8');
const quine = read('quine.ts.txt');
const cycle = read('cycle.quine.ts.txt');

describe('decompose', () => {
  it('記事の Quine から、タプルの要素を D と S として取得する', () => {
    const parts = decompose(quine);
    expect(parts?.bindings.D).toBe('"');
    expect(parts?.bindings.S?.startsWith('] extends [')).toBe(true);
    expect(quine).toBe(`type Q=['${parts?.bindings.D}',"${parts?.bindings.S}"${parts?.bindings.S}`);
  });

  it('タプルの要素の位置は、ソースコード中の値の位置を指す', () => {
    const parts = decompose(quine);
    expect(parts?.elements.map((element) => quine.slice(element.start, element.end))).toEqual([
      parts?.bindings.D,
      parts?.bindings.S,
    ]);
  });

  it('template literal type の断片を連結すると、ソースコードと一致する', () => {
    const parts = decompose(quine);
    expect(parts?.pieces.map((piece) => piece.key)).toEqual([null, 'D', null, 'D', 'S', 'D', 'S']);
    expect(parts?.pieces[0]?.text).toBe('type Q=[\'');
    expect(parts?.pieces[2]?.text).toBe('\',');
    expect(parts?.output).toBe(quine);
  });

  it('循環する Quine は、3 回分解すると最初のソースコードに戻る', () => {
    const first = decompose(cycle);
    expect(first?.bindings).toMatchObject({ D: '"', H: 'A', T: 'BC' });
    const second = decompose(first?.output ?? '');
    const third = decompose(second?.output ?? '');
    expect(new Set([cycle, first?.output, second?.output]).size).toBe(3);
    expect(third?.output).toBe(cycle);
  });

  it('形が違うソースコードには null を返す', () => {
    expect(decompose('type Q = 1')).toBeNull();
    expect(decompose('type Q=[\'"\',"x"]')).toBeNull();
    expect(decompose('type Q=[\'"\',"x"] extends [`${infer D}`]?`${D}`:never')).toBeNull();
  });
});
