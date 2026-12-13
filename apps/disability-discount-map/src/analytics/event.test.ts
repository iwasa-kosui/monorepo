import { describe, expect, it } from 'vitest';

import { AnalyticsEventSchema, normalizeKeyword, toDataPoint } from './event.ts';

describe('AnalyticsEventSchema', () => {
  it('知らない種類やジャンルは通さない', () => {
    expect(AnalyticsEventSchema.safeParse({ type: 'unknown' }).success).toBe(false);
    expect(AnalyticsEventSchema.safeParse({ type: 'place_open', placeId: 'node/1', genre: 'x' }).success).toBe(false);
  });

  it('長すぎる検索語は通さない', () => {
    const event = { type: 'search', keyword: 'あ'.repeat(41), genres: [], categories: [], conditions: [], hits: 0 };
    expect(AnalyticsEventSchema.safeParse(event).success).toBe(false);
  });
});

describe('normalizeKeyword', () => {
  it('全角半角・大文字小文字・空白をそろえ、長い分は切る', () => {
    expect(normalizeKeyword('  ＵＥＮＯ　　無料 ')).toBe('ueno 無料');
    expect(normalizeKeyword('あ'.repeat(100))).toHaveLength(40);
  });
});

describe('toDataPoint', () => {
  it('検索は条件を並べ直して決まった列に入れる', () => {
    const point = toDataPoint({
      type: 'search',
      keyword: 'Ueno',
      genres: ['museum', 'garden'],
      categories: [],
      conditions: ['free'],
      prefecture: '東京都',
      hits: 12,
    });
    expect(point).toEqual({
      indexes: ['search'],
      blobs: ['search', '', 'garden,museum', '', 'free', '東京都', 'ueno', '', ''],
      doubles: [12],
    });
  });

  it('種類が違っても列の数は同じ', () => {
    const open = toDataPoint({ type: 'place_open', placeId: 'node/1', genre: 'museum' });
    const out = toDataPoint({ type: 'outbound', placeId: 'node/1', kind: 'web', host: 'example.com' });
    expect(open.blobs).toEqual(['place_open', 'node/1', 'museum', '', '', '', '', '', '']);
    expect(out.blobs).toEqual(['outbound', 'node/1', '', '', '', '', '', 'web', 'example.com']);
    expect(toDataPoint({ type: 'comment', placeId: 'node/1' }).blobs).toHaveLength(open.blobs.length);
  });
});
