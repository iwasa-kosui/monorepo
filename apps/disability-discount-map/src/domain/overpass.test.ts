import { describe, expect, it } from 'vitest';

import { buildOverpassQuery, idStatements, incompleteReason } from './overpass.ts';
import { Rule } from './rule.ts';

describe('incompleteReason', () => {
  it('remark があれば途中までの結果とみなす', () => {
    const json = { elements: [], remark: 'runtime error: Query timed out in "query" at line 3 after 121 seconds.' };
    expect(incompleteReason(json)).toMatch(/timed out/);
  });
  it('remark が無ければ完全な結果', () => {
    expect(incompleteReason({ elements: [] })).toBeUndefined();
    expect(incompleteReason({ elements: [], remark: '' })).toBeUndefined();
    expect(incompleteReason(null)).toBeUndefined();
  });
});

const rule = (id: string, names: string[]) =>
  Rule.schema.parse({
    id,
    title: id,
    genre: 'museum',
    disabled: '無料',
    assistant: null,
    conditions: '',
    sourceUrl: 'https://example.com/',
    checkedAt: '2026-12-06',
    match: { names, brands: [], osmFilter: null },
  });

describe('idStatements', () => {
  it('要素を種類ごとに 1 つの文にまとめる', () => {
    expect(idStatements(['node/1', 'way/2', 'node/3', 'relation/4'])).toEqual([
      'node(id:1,3);',
      'way(id:2);',
      'relation(id:4);',
    ]);
  });
  it('要素が無い種類の文は作らず、形のおかしいものは捨てる', () => {
    expect(idStatements(['way/2', 'rule/abc', 'node/1;out'])).toEqual(['way(id:2);']);
    expect(idStatements([])).toEqual([]);
  });
});

describe('buildOverpassQuery', () => {
  const rules = [rule('a', ['A館', 'A館別館']), rule('b', ['B館'])];
  it('調べてある名前は要素の ID で取り、まだの名前だけ名前で探す', () => {
    const query = buildOverpassQuery('20,122,46,154', rules, { 'A館': ['node/1', 'way/2'], 'A館別館': [] });
    expect(query).toContain('  node(id:1);');
    expect(query).toContain('  way(id:2);');
    expect(query).toContain('  nwr["name"="B館"];');
    expect(query).not.toContain('"A館');
    expect(query).toContain('  nwr["charge:disabled"];');
  });
  it('今のルールに無い名前の要素は取らない', () => {
    const query = buildOverpassQuery('20,122,46,154', rules, { '消した館': ['node/9'], 'A館': ['node/1'] });
    expect(query).toContain('node(id:1);');
    expect(query).not.toContain('9');
  });
  it('同じ要素が複数の名前に当たっても 1 回だけ取る', () => {
    const query = buildOverpassQuery('20,122,46,154', rules, { 'A館': ['node/1'], 'A館別館': ['node/1'], 'B館': [] });
    expect(query).toContain('node(id:1);');
  });
});
