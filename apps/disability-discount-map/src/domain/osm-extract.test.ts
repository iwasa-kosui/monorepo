import { describe, expect, it } from 'vitest';

import { candidateTest, extractElements, filterExpressions, parseOplLine } from './osm-extract.ts';
import { Rule } from './rule.ts';

const rule = (over: Record<string, unknown>) =>
  Rule.schema.parse({
    id: 'r',
    title: 'テスト',
    genre: 'museum',
    disabled: '無料',
    assistant: null,
    conditions: '',
    sourceUrl: 'https://example.com/',
    checkedAt: '2026-12-07',
    match: { names: ['あいう美術館'], brands: [], osmFilter: null },
    ...over,
  });

describe('filterExpressions', () => {
  it('施設・割引のタグ・ルールの種類を式にし、* があればその鍵は値を問わない', () => {
    const cinema = rule({ match: { names: [], brands: ['ABC'], osmFilter: 'amenity=cinema' } });
    const leisure = rule({ match: { names: [], brands: ['DEF'], osmFilter: 'leisure=*' } });
    const exprs = filterExpressions([cinema, leisure]);
    expect(exprs).toContain('nwr/fee:disabled');
    expect(exprs).toContain('nwr/leisure');
    expect(exprs.find((e) => e.startsWith('nwr/amenity='))).toContain('cinema');
    expect(exprs.find((e) => e.startsWith('nwr/tourism='))).toContain('museum');
  });
});

describe('parseOplLine', () => {
  it('%16進数% で書かれたタグを戻す', () => {
    const el = parseOplLine('n1 Tname=%3042%%3044%,fee:disabled=no x139.5 y35.5');
    expect(el).toMatchObject({ type: 'node', id: 1, tags: { name: 'あい', 'fee:disabled': 'no' }, at: [139.5, 35.5] });
  });
  it('way の点と relation の要素を読む', () => {
    expect(parseOplLine('w2 Tbuilding=yes Nn1x1y2,n2x3y4')?.points).toEqual([[1, 2], [3, 4]]);
    expect(parseOplLine('r3 Ttype=multipolygon Mw2@outer,n1@,r9@')?.members).toEqual([
      { type: 'way', id: 2 },
      { type: 'node', id: 1 },
    ]);
  });
});

describe('extractElements', () => {
  const lines = [
    'n1 Tname=%3042%%3044%%3046%%7f8e%%8853%%9928%,tourism=museum x139 y35',
    'n2 T x139.1 y35.1',
    'w10 Tname=Park,leisure=park Nn5x139y35,n6x139.2y35.2',
    'w11 T Nn7x140y36,n8x140.2y36.4',
    'w12 Tbuilding=yes Nn9x141y37',
    'r20 Tname=Big,leisure=park Mw11@outer',
  ];
  const keep = (tags: Readonly<Record<string, string>>) => tags['name'] !== undefined;

  it('Overpass の out tags center と同じ形にし、way と relation は形を囲む四角の中心に置く', async () => {
    const els = await extractElements(() => lines, keep);
    expect(els).toEqual([
      { type: 'node', id: 1, lat: 35, lon: 139, tags: { name: 'あいう美術館', tourism: 'museum' } },
      { type: 'way', id: 10, center: { lat: 35.1, lon: 139.1 }, tags: { name: 'Park', leisure: 'park' } },
      { type: 'relation', id: 20, center: { lat: 36.2, lon: 140.1 }, tags: { name: 'Big', leisure: 'park' } },
    ]);
  });
});

describe('candidateTest', () => {
  it('ルールの名前・ブランドか、割引のタグがあれば候補にする', () => {
    const test = candidateTest([
      rule({}),
      rule({ match: { names: [], brands: ['ABC'], osmFilter: 'amenity=cinema' } }),
    ]);
    expect(test({ name: 'あいう美術館' })).toBe(true);
    expect(test({ 'name:ja': 'あいう 美術館' })).toBe(true);
    expect(test({ brand: 'ABCシネマ' })).toBe(true);
    expect(test({ 'fee:disabled': 'no' })).toBe(true);
    expect(test({ name: 'ほかの館' })).toBe(false);
  });
});
