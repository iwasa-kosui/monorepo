import { z } from 'zod';

import { Place } from './place.ts';

/** スパム対策として、本文に URL を書かせない */
const noUrl = (s: string): boolean => !/(https?:\/\/|www\.|\.(com|net|jp|org|info|xyz)\b)/i.test(s);

/** コメントの本文の長さの上限 */
export const COMMENT_MAX_LENGTH = 500;

const CommentBodySchema = z
  .string()
  // 改行は残し、ほかの制御文字だけ空白にする
  .transform((s) => s.normalize('NFKC').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n]/gu, ' ').trim())
  .pipe(z.string().min(1).max(COMMENT_MAX_LENGTH).refine(noUrl, 'URL は書けません'));

export const CommentInputSchema = z.object({
  /** どの場所へのコメントか（地図の場所の id） */
  placeId: Place.schema.shape.id,
  body: CommentBodySchema,
});
export type CommentInput = z.infer<typeof CommentInputSchema>;

const CommentIdSym = Symbol('CommentId');
const CommentIdSchema = z.uuid().brand(CommentIdSym);
export type CommentId = z.infer<typeof CommentIdSchema>;

export const CommentSchema = z.object({
  id: CommentIdSchema,
  placeId: z.string(),
  body: z.string(),
  createdAt: z.string(),
});
export type Comment = z.infer<typeof CommentSchema>;

export const CommentsResponseSchema = z.object({ comments: z.array(CommentSchema) });

/** この数だけ別々の人から通報されたら非表示にする */
export const REPORT_THRESHOLD = 3;

export const Comment = {
  schema: CommentSchema,
  idSchema: CommentIdSchema,
  parseInput: (raw: unknown) => CommentInputSchema.safeParse(raw),
  create: (input: CommentInput, id: string, now: Date): Comment =>
    CommentSchema.parse({ ...input, id, createdAt: now.toISOString() }),
} as const;
