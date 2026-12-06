import { describe, expect, it } from 'vitest';

import { Place } from './place.ts';
import { Rule } from './rule.ts';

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

describe('Rule.matches', () => {
  it('名前の完全一致で当てる（空白や全角半角は無視）', () => {
    expect(Rule.matches(museums, { name: '国立西洋美術館' })).toBe(true);
    expect(Rule.matches(museums, { name: '国立 西洋美術館' })).toBe(true);
    expect(Rule.matches(museums, { name: '国立西洋美術館前' })).toBe(false);
  });
  it('ブランドの部分一致と OSM の条件で当てる', () => {
    expect(Rule.matches(cinemas, { amenity: 'cinema', name: 'TOHOシネマズ 日比谷' })).toBe(true);
    expect(Rule.matches(cinemas, { amenity: 'cinema', brand: 'toho cinemas' })).toBe(true);
    expect(Rule.matches(cinemas, { shop: 'books', name: 'TOHOシネマズ前書店' })).toBe(false);
  });
});

describe('Rule.toDiscounts', () => {
  it('本人と介助者の割引にする', () => {
    expect(Rule.toDiscounts(museums).map((d) => [d.target, d.label, d.free, d.origin])).toEqual([
      ['disabled', '無料', true, 'rule'],
      ['assistant', '1名無料', true, 'rule'],
    ]);
  });
});

describe('Rule.overpassStatements', () => {
  it('名前とブランドの文を作る', () => {
    expect(Rule.overpassStatements([museums, cinemas])).toEqual([
      'nwr["name"~"^(国立西洋美術館)$"];',
      'nwr["amenity"="cinema"][~"^(brand|brand:ja|operator|name)$"~"TOHOシネマズ|TOHO CINEMAS",i];',
    ]);
  });
});

describe('Place.fromOverpassElement とルール', () => {
  it('OSM のタグに割引が無くても、ルールに当たれば載せる', () => {
    const place = Place.fromOverpassElement(
      { type: 'node', id: 1, lat: 35.68, lon: 139.7, tags: { amenity: 'cinema', name: 'TOHOシネマズ 新宿' } },
      [cinemas],
    );
    expect(place?.discounts[0]).toMatchObject({ origin: 'rule', label: '1000円', sourceUrl: 'https://example.com/' });
    expect(place?.genre).toBe('culture');
  });
  it('どのルールにも当たらず、割引のタグも無ければ載せない', () => {
    expect(
      Place.fromOverpassElement(
        { type: 'node', id: 1, lat: 35, lon: 139, tags: { amenity: 'cinema', name: '名画座' } },
        [
          cinemas,
        ],
      ),
    ).toBeUndefined();
  });
});
