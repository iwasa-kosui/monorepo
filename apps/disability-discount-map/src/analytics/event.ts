import { z } from 'zod';

import { Category } from '../domain/category.ts';
import { CONDITION_IDS } from '../domain/condition.ts';
import { Genre } from '../domain/genre.ts';
import { PREFECTURES } from '../domain/prefecture.ts';

/** 検索語は先頭のこの文字数までしか残さない（長い文を丸ごと残さないため） */
export const KEYWORD_MAX = 40;

const PlaceIdSchema = z.string().min(1).max(120);

/**
 * 画面の操作の記録。誰の操作かは持たない（利用者や端末の ID、位置、IP は入れない）。
 * 何が探され、何が開かれたかを数えて、台帳に足す施設や直す所を決めるのに使う
 */
export const AnalyticsEventSchema = z.discriminatedUnion('type', [
  /** 場所の詳細を開いた */
  z.object({ type: z.literal('place_open'), placeId: PlaceIdSchema, genre: Genre.schema }),
  /** 条件を変えて探した。hits は当たった件数（0 なら、探されたのに載っていない） */
  z.object({
    type: z.literal('search'),
    keyword: z.string().max(KEYWORD_MAX),
    genres: z.array(Genre.schema).max(Genre.ids.length),
    categories: z.array(Category.schema).max(Category.ids.length),
    conditions: z.array(z.enum(CONDITION_IDS)).max(CONDITION_IDS.length),
    prefecture: z.enum(PREFECTURES).optional(),
    hits: z.number().int().min(0).max(1_000_000),
  }),
  /** 公式サイトなど外のページへ進んだ、または電話をかけた */
  z.object({
    type: z.literal('outbound'),
    placeId: PlaceIdSchema.optional(),
    kind: z.enum(['web', 'tel']),
    host: z.string().max(100).optional(),
  }),
  /** 場所を共有した */
  z.object({ type: z.literal('share'), placeId: PlaceIdSchema, result: z.enum(['shared', 'copied', 'cancelled']) }),
  /** 現在地を使った。位置そのものは送らない */
  z.object({ type: z.literal('locate'), result: z.enum(['ok', 'failed', 'unsupported']) }),
  /** 場所にコメントを書いた。本文は送らない */
  z.object({ type: z.literal('comment'), placeId: PlaceIdSchema }),
]);
export type AnalyticsEvent = z.infer<typeof AnalyticsEventSchema>;

/** Workers Analytics Engine に書く 1 行 */
export type DataPoint = Readonly<{ indexes: [string]; blobs: string[]; doubles: number[] }>;

/** 検索語をそろえる（全角半角・大文字小文字・空白）。長すぎる分は切る */
export const normalizeKeyword = (keyword: string): string =>
  keyword.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, KEYWORD_MAX);

/**
 * 記録を Analytics Engine の 1 行にする。列の並びは変えない（変えると過去の行と合わなくなる）。
 * blob1: 種類 / blob2: 場所の id / blob3: ジャンル / blob4: 種類（カテゴリ） / blob5: 条件 / blob6: 都道府県
 * blob7: 検索語 / blob8: 補足（結果・リンクの種類） / blob9: リンク先のホスト / double1: 当たった件数
 */
export const toDataPoint = (event: AnalyticsEvent): DataPoint => {
  const row = (
    f: Partial<{
      placeId: string;
      genres: string;
      categories: string;
      conditions: string;
      prefecture: string;
      keyword: string;
      detail: string;
      host: string;
      hits: number;
    }>,
  ): DataPoint => ({
    indexes: [event.type],
    blobs: [
      event.type,
      f.placeId ?? '',
      f.genres ?? '',
      f.categories ?? '',
      f.conditions ?? '',
      f.prefecture ?? '',
      f.keyword ?? '',
      f.detail ?? '',
      f.host ?? '',
    ],
    doubles: [f.hits ?? 0],
  });
  switch (event.type) {
    case 'place_open':
      return row({ placeId: event.placeId, genres: event.genre });
    case 'search':
      return row({
        genres: [...event.genres].sort().join(','),
        categories: [...event.categories].sort().join(','),
        conditions: [...event.conditions].sort().join(','),
        prefecture: event.prefecture ?? '',
        keyword: normalizeKeyword(event.keyword),
        hits: event.hits,
      });
    case 'outbound':
      return row({ placeId: event.placeId ?? '', detail: event.kind, host: event.host ?? '' });
    case 'share':
      return row({ placeId: event.placeId, detail: event.result });
    case 'locate':
      return row({ detail: event.result });
    case 'comment':
      return row({ placeId: event.placeId });
  }
};
