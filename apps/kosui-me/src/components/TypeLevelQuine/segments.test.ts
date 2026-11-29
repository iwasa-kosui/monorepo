import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { jsQuineSegments, typeQuineSegments } from './segments';

const read = (name: string): string =>
  readFileSync(join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.${name}`), 'utf8');

describe('typeQuineSegments', () => {
  it.each([
    ['quine.ts.txt', `['"',"]`],
    ['cycle.quine.ts.txt', `['"','ABC',"]`],
  ])('%s を、宣言の頭・データ部・ロジック部に分ける', (name, dataHead) => {
    const source = read(name);
    const segments = typeQuineSegments(source);
    expect(segments?.map((segment) => segment.part)).toEqual([undefined, 'data', 'logic']);
    expect(segments?.map((segment) => segment.text).join('')).toBe(source);
    expect(segments?.[0]?.text).toBe('type Q=');

    // データ部の最後の要素は、タプルを閉じる ] とロジック部をつないだ文字列である。
    const logic = segments?.[2]?.text ?? '';
    expect(logic.startsWith(' extends [')).toBe(true);
    expect(segments?.[1]?.text).toBe(`${dataHead}${logic}"]`);
  });

  it('形が違うソースコードには null を返す', () => {
    expect(typeQuineSegments('type Q = 1')).toBeNull();
  });
});

describe('jsQuineSegments', () => {
  it('1 行目をデータ部、2 行目をロジック部にする', () => {
    const source = read('quine.js.txt');
    const segments = jsQuineSegments(source);
    expect(segments.map((segment) => segment.part)).toEqual(['data', undefined, 'logic']);
    expect(`${segments.map((segment) => segment.text).join('')}\n`).toBe(source);
    expect(segments[0]?.text.startsWith('const data = ')).toBe(true);
    expect(segments[2]?.text.startsWith('console.log(')).toBe(true);
  });
});
