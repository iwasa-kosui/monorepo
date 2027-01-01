import { describe, expect, it } from 'vitest';

import { FACILITIES } from '../data/facilities.ts';
import { Facility } from './facility.ts';
import { Place } from './place.ts';
import { Rule } from './rule.ts';
import { RULES } from './rules.ts';

const museum = Rule.schema.parse({
  id: 'test-museum',
  title: 'テスト美術館の割引',
  genre: 'museum',
  disabled: '無料',
  assistant: '1名無料',
  conditions: '',
  sourceUrl: 'https://example.com/',
  checkedAt: '2026-12-09',
  match: { names: ['テスト美術館'], brands: [], osmFilter: null },
});
const cinema = Rule.schema.parse({
  id: 'test-cinema',
  title: 'テストシネマの割引',
  genre: 'culture',
  disabled: '1000円',
  assistant: null,
  conditions: '',
  sourceUrl: 'https://example.com/',
  checkedAt: '2026-12-09',
  match: { names: [], brands: ['テストシネマ'], osmFilter: 'amenity=cinema' },
});

describe('Facility.toPlaces', () => {
  it('当たるルールから割引を作る', () => {
    const [p] = Facility.toPlaces(
      [{ id: 'node/1', name: 'テスト美術館', lat: 35, lon: 139, genre: 'museum', rules: ['test-museum'] }],
      [museum],
    );
    expect(p).toMatchObject({ id: 'node/1', name: 'テスト美術館', hasName: true });
    expect(p?.discounts.map((d) => [d.origin, d.target, d.label])).toEqual([
      ['rule', 'disabled', '無料'],
      ['rule', 'assistant', '1名無料'],
    ]);
    expect(p && Place.isFree(p)).toBe(true);
  });
  it('OSM から移した料金も割引にする。チェーンのルールが当たればチェーンの店にする', () => {
    const osm = {
      target: 'disabled' as const,
      free: false,
      label: '500円',
      source: 'charge:disabled',
      origin: 'osm' as const,
    };
    const [p] = Facility.toPlaces(
      [{
        id: 'way/2',
        name: 'テストシネマ 渋谷',
        lat: 35,
        lon: 139,
        genre: 'culture',
        rules: ['test-cinema'],
        osmDiscounts: [osm],
      }],
      [cinema],
    );
    expect(p?.discounts.map((d) => d.origin)).toEqual(['osm', 'rule']);
    expect(p?.chain).toBe(true);
  });
  it('ルールが無くなり、割引も無くなった施設は出さない', () => {
    expect(
      Facility.toPlaces([{ id: 'node/3', name: 'x', lat: 35, lon: 139, genre: 'museum', rules: ['gone'] }], [museum]),
    ).toEqual([]);
  });
});

describe('FACILITIES', () => {
  it('どの施設も形が正しく、id が重ならず、割引のある場所になる', () => {
    for (const f of FACILITIES) Facility.schema.parse(f);
    expect(new Set(FACILITIES.map((f) => f.id)).size).toBe(FACILITIES.length);
    expect(Facility.toPlaces(FACILITIES, RULES)).toHaveLength(FACILITIES.length);
  });
  it('国立科学博物館附属自然教育園は、植物園の 1 件だけにする', () => {
    expect(FACILITIES.filter((f) => f.name.includes('自然教育園')).map((f) => [f.id, f.category])).toEqual([
      ['way/81366899', 'botanical'],
    ]);
  });
});
