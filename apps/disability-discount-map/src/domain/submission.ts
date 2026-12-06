import { z } from 'zod';

import type { Discount } from './discount.ts';
import { Genre } from './genre.ts';
import type { Place } from './place.ts';

/** スパム対策として、本文に URL を書かせない */
const noUrl = (s: string): boolean => !/(https?:\/\/|www\.|\.(com|net|jp|org|info|xyz)\b)/i.test(s);

const text = (min: number, max: number) =>
  z
    .string()
    .transform((s) => s.normalize('NFKC').replace(/\p{Cc}/gu, ' ').trim())
    .pipe(z.string().min(min).max(max).refine(noUrl, 'URL は書けません'));

export const SubmissionInputSchema = z.object({
  name: text(1, 60),
  genre: Genre.schema,
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  /** 誰が割引になるか */
  target: z.enum(['disabled', 'assistant', 'both']),
  /** 料金の表記（例: 無料、500円、半額） */
  discount: text(1, 30),
  /** 条件や補足（例: 手帳の提示が必要） */
  note: text(0, 200),
  /** 既存の OSM の施設に紐づけるとき */
  osmId: z.string().regex(/^(node|way|relation)\/\d+$/).optional(),
});
export type SubmissionInput = z.infer<typeof SubmissionInputSchema>;

const SubmissionIdSym = Symbol('SubmissionId');
const SubmissionIdSchema = z.uuid().brand(SubmissionIdSym);
export type SubmissionId = z.infer<typeof SubmissionIdSchema>;

/** 廃止したジャンル。保存済みの投稿を捨てないよう「その他」として読む */
const RETIRED_GENRES: Readonly<Record<string, string>> = { toilets: 'other' };

export const SubmissionSchema = z.object({
  id: SubmissionIdSchema,
  name: z.string(),
  genre: z.preprocess((v) => (typeof v === 'string' ? (RETIRED_GENRES[v] ?? v) : v), Genre.schema),
  lat: z.number(),
  lon: z.number(),
  target: z.enum(['disabled', 'assistant', 'both']),
  discount: z.string(),
  note: z.string(),
  osmId: z.string().optional(),
  createdAt: z.string(),
});
export type Submission = z.infer<typeof SubmissionSchema>;

export const SubmissionsResponseSchema = z.object({ submissions: z.array(SubmissionSchema) });

/** この数だけ別々の人から通報されたら非表示にする */
export const REPORT_THRESHOLD = 3;

export const Submission = {
  schema: SubmissionSchema,
  idSchema: SubmissionIdSchema,
  parseInput: (raw: unknown) => SubmissionInputSchema.safeParse(raw),
  create: (input: SubmissionInput, id: string, now: Date): Submission =>
    SubmissionSchema.parse({ ...input, id, createdAt: now.toISOString() }),
  toPlace: (s: Submission): Place => {
    const free = /^(無料|0円|タダ)/.test(s.discount);
    const date = s.createdAt.slice(0, 10);
    const base = {
      free,
      label: s.discount,
      source: `利用者の投稿（${date}）`,
      origin: 'submission' as const,
      note: s.note === '' ? undefined : s.note,
    };
    const discounts: Discount[] = [];
    if (s.target !== 'assistant') discounts.push({ target: 'disabled', ...base });
    if (s.target !== 'disabled') discounts.push({ target: 'assistant', ...base });
    return {
      id: `submission/${s.id}` as Place['id'],
      name: s.name,
      hasName: true,
      lat: s.lat,
      lon: s.lon,
      genre: s.genre,
      discounts,
    };
  },
} as const;
