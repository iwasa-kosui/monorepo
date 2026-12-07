import { describe, expect, it } from 'vitest';

import { Category } from './category.ts';
import { Genre } from './genre.ts';

describe('Category.classify', () => {
  it('タグで決まる種類は、名前に関わらずその種類にする', () => {
    expect(Category.classify({ tags: { amenity: 'cinema' }, name: 'TOHOシネマズ 新宿', genre: 'culture' })).toBe(
      'cinema',
    );
    expect(Category.classify({ tags: { amenity: 'karaoke_box' }, name: 'ビッグエコー', genre: 'karaoke' })).toBe(
      'karaoke',
    );
    expect(Category.classify({ tags: { amenity: 'bicycle_parking' }, name: '', genre: 'parking' })).toBe(
      'bicycle_parking',
    );
  });
  it('広い意味のタグしか無ければ、名前で細かく見分ける', () => {
    expect(Category.classify({ tags: { tourism: 'museum' }, name: '国立西洋美術館', genre: 'museum' })).toBe(
      'art_museum',
    );
    expect(Category.classify({ tags: { tourism: 'museum' }, name: '国立科学博物館', genre: 'museum' })).toBe('science');
    expect(Category.classify({ tags: { tourism: 'museum' }, name: '江戸東京たてもの園', genre: 'museum' })).toBe(
      'museum',
    );
    expect(Category.classify({ tags: { tourism: 'zoo' }, name: 'サンシャイン水族館', genre: 'leisure' })).toBe(
      'aquarium',
    );
  });
  it('名前に複数の種類の言葉があれば、先に並べた種類にする', () => {
    expect(Category.classify({ tags: {}, name: '東京都庭園美術館', genre: 'museum' })).toBe('art_museum');
  });
  it('名前は、その場所と同じジャンルの種類から見分ける', () => {
    // 公園として登録された「動物公園」は公園のままにする
    expect(Category.classify({ tags: { leisure: 'park' }, name: 'こども動物公園', genre: 'garden' })).toBe('park');
    expect(Category.classify({ tags: { tourism: 'zoo' }, name: '多摩動物公園', genre: 'leisure' })).toBe('zoo');
  });
  it('ジャンルが「その他」なら、名前だけで見分ける', () => {
    expect(Category.classify({ tags: {}, name: '市民プール', genre: 'other' })).toBe('pool');
    expect(Category.classify({ tags: {}, name: 'なにかの施設', genre: 'other' })).toBeUndefined();
  });
  it('見分けられなくても、ジャンルに種類が 1 つしかなければそれにする', () => {
    expect(Category.classify({ tags: {}, name: 'ジャンカラ 梅田店', genre: 'karaoke' })).toBe('karaoke');
    expect(Category.classify({ tags: {}, name: 'なにかの施設', genre: 'leisure' })).toBeUndefined();
  });
});

describe('Category.of', () => {
  it('データに入っている種類を優先し、無ければ名前とジャンルから見分ける', () => {
    expect(Category.of({ category: 'theatre', name: 'イオンシネマ', genre: 'culture' })).toBe('theatre');
    expect(Category.of({ name: 'イオンシネマ', genre: 'culture' })).toBe('cinema');
  });
});

describe('Category.all', () => {
  it('どの種類も、あるジャンルに属している', () => {
    for (const c of Category.all()) expect(Genre.ids).toContain(c.genre);
    expect(Category.all().map((c) => c.id)).toEqual([...Category.ids]);
  });
});
