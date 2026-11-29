import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { relaySegments } from './relay';

const read = (name: string): string =>
  readFileSync(join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.${name}`), 'utf8');
const typescript = read('relay.ts.txt');
const javascript = read('relay.js.txt');
const dataOf = (source: string) =>
  relaySegments(source)?.filter((segment) => segment.kind === 'data').map((segment) => segment.text);

describe('relaySegments', () => {
  it.each([
    [
      'TypeScript',
      typescript,
      'S1',
      'type Q=[\'"\',"',
      '] extends [`${infer D}`,`${infer S1}`,`${infer S2}`]?`',
      '`:never',
    ],
    ['JavaScript', javascript, 'S2', 'const[D,S1,S2]=[\'"\',"', '];console.log(`', '`)'],
  ])('%s のプログラムを、頭の部分・2 つのデータ・ロジック部に分ける', (_, source, key, head, before, after) => {
    const segments = relaySegments(source) ?? [];
    expect(segments.map((segment) => segment.text).join('')).toBe(source);
    expect(segments[0]).toEqual({ kind: 'text', text: head });
    expect(segments.filter((segment) => segment.kind === 'data').map((segment) => segment.key)).toEqual(['S1', 'S2']);

    // 実行されるロジック部は、データの 1 つと同じ内容である。
    const logic = segments.filter((segment) => segment.kind === 'logic' || segment.kind === 'template');
    expect(logic.map((segment) => segment.kind)).toEqual(['logic', 'template', 'logic']);
    expect(logic.map((segment) => 'key' in segment && segment.key)).toEqual([key, key, key]);
    expect(logic[0]?.text).toBe(before);
    expect(logic[2]?.text).toBe(after);
    expect(logic.map((segment) => segment.text).join('')).toBe(dataOf(source)?.[key === 'S1' ? 0 : 1]);
  });

  it('2 つのプログラムは、同じ 2 つのデータを保持する', () => {
    expect(dataOf(typescript)).toHaveLength(2);
    expect(dataOf(javascript)).toEqual(dataOf(typescript));
  });

  it('形が違うソースコードには null を返す', () => {
    expect(relaySegments('type Q = 1')).toBeNull();
    expect(relaySegments('type Q=[\'"\',"a","b","c"]x')).toBeNull();
  });
});
