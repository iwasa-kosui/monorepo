import { describe, expect, it } from 'vitest';

import { Place } from './place.ts';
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

describe('Rule.matches', () => {
  it('名前の完全一致で当てる（空白や全角半角は無視）', () => {
    expect(Rule.matches(museums, { name: '国立西洋美術館', tourism: 'museum' })).toBe(true);
    expect(Rule.matches(museums, { name: '国立 西洋美術館', tourism: 'museum' })).toBe(true);
    expect(Rule.matches(museums, { name: '国立西洋美術館前', tourism: 'museum' })).toBe(false);
  });
  it('体育館・プール・温泉・プラネタリウムも名前で当てる', () => {
    const pool = {
      ...museums,
      match: { ...museums.match, names: ['東京体育館', 'もえぎの湯', 'まるちたいけんドーム'] },
    };
    expect(Rule.matches(pool, { name: '東京体育館', leisure: 'sports_centre' })).toBe(true);
    expect(Rule.matches(pool, { name: 'もえぎの湯', amenity: 'public_bath' })).toBe(true);
    expect(Rule.matches(pool, { name: 'まるちたいけんドーム', amenity: 'planetarium' })).toBe(true);
    expect(Rule.matches(pool, { name: '東京体育館', highway: 'bus_stop' })).toBe(false);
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
      'nwr["name"="国立西洋美術館"];',
      'nwr["amenity"="cinema"];',
    ]);
  });
  it('当たる要素を調べてある名前は、文にしない', () => {
    expect(Rule.overpassStatements([museums, cinemas], new Set(['国立西洋美術館']))).toEqual([
      'nwr["amenity"="cinema"];',
    ]);
  });
  it('名前の中の引用符は逃がす', () => {
    expect(Rule.nameStatement('西洋"美術館')).toBe('nwr["name"="西洋\\"美術館"];');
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

describe('名前で当てるのは施設だけ', () => {
  it('同じ名前の駅や案内板には当てない', () => {
    expect(Rule.matches(museums, { name: '国立西洋美術館', public_transport: 'stop_position' })).toBe(false);
    expect(Rule.matches(museums, { name: '国立西洋美術館', tourism: 'information' })).toBe(false);
    expect(Rule.matches(museums, { name: '国立西洋美術館', tourism: 'museum' })).toBe(true);
  });
});

describe('Place.fromOverpassResponse', () => {
  it('近くにある同じ名前の施設を 1 つにまとめ、relation を残す', () => {
    const tags = { name: '国立西洋美術館', tourism: 'museum' };
    const places = Place.fromOverpassResponse(
      {
        elements: [
          { type: 'node', id: 1, lat: 35.7155, lon: 139.7759, tags },
          { type: 'relation', id: 2, center: { lat: 35.7154, lon: 139.776 }, tags },
          { type: 'node', id: 3, lat: 34.0, lon: 135.0, tags },
        ],
      },
      [museums],
    );
    expect(places.map((p) => p.id)).toEqual(['relation/2', 'node/3']);
  });
  it('ハングルだけの名前の場所は除く', () => {
    expect(
      Place.fromOverpassElement({
        type: 'node',
        id: 1,
        lat: 35,
        lon: 129,
        tags: { amenity: 'cinema', name: 'TOHOシネマズ 조이' },
      }, [cinemas]),
    ).toBeDefined();
    expect(
      Place.fromOverpassElement({
        type: 'node',
        id: 1,
        lat: 35,
        lon: 129,
        tags: { amenity: 'cinema', name: '조이엔시네마', 'charge:disabled': '0 KRW' },
      }, [cinemas]),
    ).toBeUndefined();
  });
});

describe('RULES', () => {
  it('id とタイトルが重ならない（位置から場所を出すかをタイトルで見分けるため）', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    expect(new Set(RULES.map((r) => r.title)).size).toBe(RULES.length);
  });
});

describe('Rule.overpassStatements と位置', () => {
  it('位置を書いたルールの、まだ調べていない名前は探さない', () => {
    const located = RULES.find((r) => r.location !== undefined && r.match.names.length > 0);
    const plain = RULES.find((r) => r.location === undefined && r.match.names.length > 0);
    if (!located || !plain) throw new Error('ルールが見つからない');
    const statements = Rule.overpassStatements([located, plain]);
    expect(statements).toContain(Rule.nameStatement(plain.match.names[0] as string));
    expect(statements).not.toContain(Rule.nameStatement(located.match.names[0] as string));
  });
});
