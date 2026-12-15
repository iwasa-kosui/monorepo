import { describe, expect, it } from 'vitest';

import { PlaceIndex } from '../api/place-index.ts';
import { RESPONSE } from '../api/test-fixtures.ts';
import type { Place } from '../domain/place.ts';
import { Prefecture, PREFECTURES } from '../domain/prefecture.ts';
import { buildSeoPages, categoryPath, prefecturePath } from './pages.ts';

/** 東京都に 3 件以上あるように、テストの場所を増やす */
const copies = (p: Place, n: number): Place[] =>
  Array.from({ length: n }, (_, i) => ({ ...p, id: `${p.id}-${i}` as Place['id'], name: `${p.name}${i + 1}` }));

const index = PlaceIndex.build({
  ...RESPONSE,
  places: [
    ...copies(RESPONSE.places[0]!, 3),
    RESPONSE.places[1]!,
    ...RESPONSE.places.slice(2),
    ...copies(RESPONSE.places[3]!, 3),
  ],
});
const { pages, hubs } = buildSeoPages({ index, lastmod: '2026-12-01' });
const page = (path: string) => pages.find((p) => p.path === path)!;

describe('Prefecture.slug', () => {
  it('47 都道府県に重ならない名前を付ける', () => {
    const slugs = PREFECTURES.map(Prefecture.slug);
    expect(new Set(slugs).size).toBe(47);
    expect(Prefecture.slug('東京都')).toBe('tokyo');
    expect(Prefecture.slug('沖縄県')).toBe('okinawa');
  });
});

describe('buildSeoPages', () => {
  it('場所が 3 件以上ある都道府県・種類だけページを作る', () => {
    expect(hubs.prefectures).toEqual([{ path: '/prefectures/tokyo/', label: '東京都', count: 8 }]);
    expect(pages.map((p) => p.path)).toContain(prefecturePath('東京都'));
    expect(pages.map((p) => p.path)).not.toContain(prefecturePath('大阪府'));
    expect(categoryPath('art_museum')).toBe('/categories/art-museum/');
  });

  it('先頭に件数と主な施設の要約を置き、チェーンの店は制度ごとにまとめる', () => {
    const tokyo = page('/prefectures/tokyo/');
    expect(tokyo.html).toContain('<h1>東京都で障害者手帳の割引・無料が使える施設</h1>');
    expect(tokyo.html).toContain(
      '東京都で障害者手帳（身体・療育・精神）を見せると割引・無料になる施設は 4 件あります。',
    );
    expect(tokyo.html).toContain('上野の森美術館1');
    expect(tokyo.html).toContain('カラオケ上野の障害者割引（4 店）');
    expect(tokyo.html.match(/<h3>カラオケ上野\d?<\/h3>/g)).toBeNull();
  });

  it('構造化データにパンくず・場所の一覧・よくある質問を入れる', () => {
    const tokyo = page('/prefectures/tokyo/');
    for (const type of ['CollectionPage', 'BreadcrumbList', 'ItemList', 'FAQPage', 'GeoCoordinates']) {
      expect(tokyo.html).toContain(`"@type":"${type}"`);
    }
    expect(tokyo.html).toContain('<link rel="canonical" href="https://disability.kosui.me/prefectures/tokyo/" />');
    expect(tokyo.html).toContain('<link rel="alternate" type="text/markdown" href="/prefectures/tokyo/index.md"');
  });

  it('同じ内容の Markdown も作る', () => {
    const md = page('/prefectures/tokyo/').markdown;
    expect(md.startsWith('# 東京都で障害者手帳の割引・無料が使える施設\n\n> ')).toBe(true);
    expect(md).toContain('### 上野の森美術館1');
    expect(md).toContain('## よくある質問');
  });

  it('種類のページは都道府県ごとに分ける', () => {
    const museum = page('/categories/art-museum/');
    expect(museum.html).toContain('<h2 id="tokyo">東京都</h2>');
    expect(page('/categories/karaoke/').html).toContain('全国のカラオケでは、チェーンの店 4 店');
  });
});
