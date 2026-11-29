import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { relaySegments } from './relay';

const read = (stage: number): string =>
  readFileSync(
    join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.relay-${stage}.quine.ts.txt`),
    'utf8',
  );
const dataOf = (stage: number) =>
  relaySegments(read(stage))?.filter((segment) => segment.kind === 'data').map((segment) => segment.text);

describe('relaySegments', () => {
  it.each([
    [
      1,
      'type Q=[\'"\',"',
      '] extends [`${infer D}`,`${infer S1}`,`${infer S2}`,`${infer S3}`,`${infer S4}`]?`',
      '`:never',
    ],
    [2, 'type Q=keyof{[D in\'"\'as keyof{[S1 in"', 'as`', '`]:0}]:0}]:0}]:0}]:0}'],
    [
      3,
      'type Q=F<\'"\',"',
      '>;type F<D extends string,S1 extends string,S2 extends string,S3 extends string,S4 extends string>=`',
      '`',
    ],
    [4, 'type T=[\'"\',"', '];type Q=`', '`'],
  ])('%i つ目のプログラムを、頭の部分・4 つのデータ・ロジック部に分ける', (stage, head, before, after) => {
    const source = read(stage);
    const segments = relaySegments(source) ?? [];
    expect(segments.map((segment) => segment.text).join('')).toBe(source);
    expect(segments[0]).toEqual({ kind: 'text', text: head });
    expect(segments.filter((segment) => segment.kind === 'data').map((segment) => segment.key)).toEqual([
      'S1',
      'S2',
      'S3',
      'S4',
    ]);

    // 実行されるロジック部は、その段階の番号のデータと同じ内容である。
    const key = `S${stage}`;
    const logic = segments.slice(-3);
    expect(logic.map((segment) => segment.kind)).toEqual(['logic', 'template', 'logic']);
    expect(logic.map((segment) => 'key' in segment && segment.key)).toEqual([key, key, key]);
    expect(logic[0]?.text).toBe(before);
    expect(logic[2]?.text).toBe(after);
    expect(logic.map((segment) => segment.text).join('')).toBe(dataOf(stage)?.[stage - 1]);
  });

  it('4 つのプログラムは、同じ 4 つのデータを保持する', () => {
    expect(dataOf(1)).toHaveLength(4);
    for (const stage of [2, 3, 4]) {
      expect(dataOf(stage)).toEqual(dataOf(1));
    }
  });

  it('形が違うソースコードには null を返す', () => {
    expect(relaySegments('type Q = 1')).toBeNull();
    expect(relaySegments('type Q=[\'"\',"a","b","c"]x')).toBeNull();
  });
});
