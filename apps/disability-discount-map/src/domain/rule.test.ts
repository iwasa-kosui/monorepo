import { describe, expect, it } from 'vitest';

import { FACILITIES } from '../data/facilities.ts';
import { Rule } from './rule.ts';
import { RULES } from './rules.ts';

const museums = Rule.schema.parse({
  id: 'test-museums',
  title: 'テスト国立美術館',
  genre: 'museum',
  disabled: '無料',
  assistant: '1名無料',
  conditions: '障害者手帳の提示',
  sourceUrl: 'https://example.com/',
  checkedAt: '2026-12-06',
  match: { names: ['国立西洋美術館'], brands: [], osmFilter: null },
});
const cinemas = Rule.schema.parse({
  id: 'test-cinema',
  title: 'テストシネマ',
  genre: 'culture',
  disabled: '1000円',
  assistant: null,
  conditions: '',
  sourceUrl: 'https://example.com/',
  checkedAt: '2026-12-06',
  match: { names: [], brands: ['TOHOシネマズ', 'TOHO CINEMAS'], osmFilter: 'amenity=cinema' },
});

describe('Rule.toDiscounts', () => {
  it('本人と介助者の割引にする', () => {
    expect(Rule.toDiscounts(museums).map((d) => [d.target, d.label, d.free, d.origin])).toEqual([
      ['disabled', '無料', true, 'rule'],
      ['assistant', '1名無料', true, 'rule'],
    ]);
  });
});

describe('Rule.candidateTest', () => {
  it('名前の完全一致とブランドの部分一致を、文字だけで見る', () => {
    const test = Rule.candidateTest([museums, cinemas]);
    expect(test({ name: '国立 西洋美術館' })).toBe(true);
    expect(test({ name: 'TOHOシネマズ 新宿' })).toBe(true);
    expect(test({ brand: 'TOHO CINEMAS' })).toBe(true);
    expect(test({ name: '国立西洋美術館前' })).toBe(false);
  });
});

describe('RULES と台帳', () => {
  it('id とタイトルが重ならない（位置から場所を出すかをタイトルで見分けるため）', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    expect(new Set(RULES.map((r) => r.title)).size).toBe(RULES.length);
  });
  it('台帳の施設が指すルールはすべてある', () => {
    const ids = new Set(RULES.map((r) => r.id));
    expect(FACILITIES.flatMap((f) => f.rules ?? []).filter((id) => !ids.has(id))).toEqual([]);
  });
  it('チェーン以外のルールは、位置を書くか台帳の施設に当てる（どちらも無いと地図に出ない）', () => {
    const used = new Set(FACILITIES.flatMap((f) => f.rules ?? []));
    const orphans = RULES.filter((r) => !Rule.isChain(r) && r.location === undefined && !used.has(r.id));
    expect(orphans.map((r) => r.id)).toEqual([]);
  });
  it('住民以外は無料でない割引を、「無料」で始めない（地図の札が「無料」になるため）', () => {
    const wrong = RULES.filter((r) => /^無料.*以外は/.test(r.disabled));
    expect(wrong.map((r) => r.id)).toEqual([]);
  });
  it('住民の料金しか書いていないルールは、住民限定にする', () => {
    const wrong = RULES.filter((r) => /^[^（]*在住は無料$/.test(r.disabled) && r.eligibility !== 'residents');
    expect(wrong.map((r) => r.id)).toEqual([]);
  });
});
