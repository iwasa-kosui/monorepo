import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { decompose } from './decompose';

const quine = readFileSync(
  join(process.cwd(), 'src/content/posts/2026-11-30-type-level-quine.quine.ts.txt'),
  'utf8',
);

describe('decompose', () => {
  it('記事の Quine を、型の評価と同じ断片に分解する', () => {
    const parts = decompose(quine);
    expect(parts).not.toBeNull();
    expect(parts?.d).toBe('"');
    expect(parts?.a).toBe('type Q=[\'');
    expect(parts?.b).toBe('\',');
    expect(parts?.s).toBe(`${parts?.a}#${parts?.b}@${parts?.c}`);
  });

  it('断片を連結すると、ソースコードと一致する', () => {
    const parts = decompose(quine);
    expect(parts?.pieces.map((piece) => piece.key).join('')).toBe('ADBDSDC');
    expect(parts?.pieces.map((piece) => piece.text).join('')).toBe(quine);
  });

  it('ソースコードを、タプルの要素とその前後に分ける', () => {
    const parts = decompose(quine);
    expect(`${parts?.head}${parts?.d}${parts?.between}${parts?.s}${parts?.tail}`).toBe(quine);
  });

  it('形が違うソースコードには null を返す', () => {
    expect(decompose('type Q = 1')).toBeNull();
    expect(decompose('type Q=[\'"\',"no markers"]')).toBeNull();
  });
});
