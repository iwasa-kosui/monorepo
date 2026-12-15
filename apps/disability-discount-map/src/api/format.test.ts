import { describe, expect, it } from 'vitest';

import { mapUrl, placeMarkdown, searchMarkdown, toApiPlace, toApiSearchResponse } from './format.ts';
import { PlaceIndex } from './place-index.ts';
import { PlaceQuerySchema, searchPlaces } from './place-query.ts';
import { ApiPlaceSchema } from './schema.ts';
import { RESPONSE } from './test-fixtures.ts';

const index = PlaceIndex.build(RESPONSE);

describe('toApiPlace', () => {
  it('本人と介助者の割引・出典・地図の URL を、出力のスキーマに合う形で返す', () => {
    const place = ApiPlaceSchema.parse(toApiPlace(index, index.places[2]!, 1.234));
    expect(place).toMatchObject({
      id: 'rule/aquarium',
      genre_label: '観光・レジャー',
      category: 'aquarium',
      category_label: '水族館',
      prefecture: '大阪府',
      distance_km: 1.23,
      map_url: 'https://disability.kosui.me/?place=rule%2Faquarium',
    });
    expect(place.discounts.map((d) => [d.target_label, d.price, d.residents_only])).toEqual([
      ['本人', '半額', true],
      ['介助者', '1名半額', true],
    ]);
    expect(place.discounts[0]?.source_url).toBe('https://example.com/');
  });

  it('OSM のタグは出典の名前にしない', () => {
    const osm = {
      ...RESPONSE.places[0]!,
      discounts: [
        { target: 'disabled' as const, free: true, label: '無料', source: 'charge:disabled=0', origin: 'osm' as const },
      ],
    };
    const i = PlaceIndex.build({ ...RESPONSE, places: [osm] });
    expect(toApiPlace(i, i.places[0]!).discounts[0]?.source).toBeNull();
  });
});

describe('Markdown', () => {
  it('Markdown を壊す文字を逃がす', () => {
    const md = placeMarkdown({ ...toApiPlace(index, index.places[0]!), name: '*美術館* [1]' });
    expect(md).toContain('### \\*美術館\\* \\[1\\]');
  });

  it('続きがあれば次の offset を、無ければ見つからなかったことを書き、注意を添える', () => {
    const some = toApiSearchResponse(index, searchPlaces(index, PlaceQuerySchema.parse({ limit: 1 })), 0);
    expect(searchMarkdown(some)).toContain('続きは offset=1 で取れます');
    expect(searchMarkdown(some)).toContain('公式ページで確かめる');
    const none = toApiSearchResponse(index, searchPlaces(index, PlaceQuerySchema.parse({ q: 'ありえない' })), 0);
    expect(searchMarkdown(none)).toContain('条件に当たる場所はありませんでした');
  });
});

describe('mapUrl', () => {
  it('画面の共有と同じ形の URL にする', () => {
    expect(mapUrl('node/1')).toBe('https://disability.kosui.me/?place=node%2F1');
  });
});
