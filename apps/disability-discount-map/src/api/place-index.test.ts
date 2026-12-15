import { describe, expect, it } from 'vitest';

import { searchIndexOf } from '../domain/search.ts';
import { PlaceIndex } from './place-index.ts';
import { RESPONSE } from './test-fixtures.ts';

describe('PlaceIndex.build', () => {
  const index = PlaceIndex.build(RESPONSE);

  it('同じ割引は 1 つにまとめ、添字で指す', () => {
    const chainA = { ...RESPONSE.places[3]!, id: 'rule/karaoke-a' } as (typeof RESPONSE.places)[number];
    const twice = PlaceIndex.build({ ...RESPONSE, places: [RESPONSE.places[3]!, chainA] });
    expect(twice.discounts).toHaveLength(RESPONSE.places[3]!.discounts.length);
    expect(twice.places[0]?.discounts).toEqual(twice.places[1]?.discounts);
  });

  it('添字から元の割引に戻せる', () => {
    for (const [i, row] of index.places.entries()) {
      expect(PlaceIndex.discountsOf(index, row)).toEqual(RESPONSE.places[i]?.discounts);
    }
  });

  it('都道府県と条件を求めておく', () => {
    expect(index.places.map((p) => p.prefecture)).toEqual(['東京都', '東京都', '大阪府', '東京都']);
    expect(index.places[2]?.conditions).not.toContain('openToAll');
  });

  it('JSON にして読み直しても、画面の検索と同じ文字列で探す', () => {
    const reloaded = JSON.parse(JSON.stringify(index)) as PlaceIndex;
    for (const [i, row] of reloaded.places.entries()) {
      expect(PlaceIndex.searchIndexOf(reloaded, row)).toEqual(searchIndexOf(RESPONSE.places[i]!));
    }
  });
});
