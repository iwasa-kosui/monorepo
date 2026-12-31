import { z } from 'zod';

import { CollectionSchema, ContentPathSchema } from './content.ts';

export type ArticleSummary = Readonly<{
  path: string;
  frontmatter: string;
  /** 選んだブランチの PR で変更されている */
  changed: boolean;
}>;

export type PullRequest = Readonly<{
  number: number;
  title: string;
  branch: string;
  url: string;
}>;

export type PushError = Readonly<{
  /** 失敗したときの rev。そのあとに編集すれば、また push を試す */
  rev: number;
  code: ErrorCode;
  message: string;
  tries: number;
  /** 次に試す時刻。null なら、編集か手動の push を待つ */
  retryAt: number | null;
}>;

/** 今の内容の push が失敗したままなら、その理由 */
export const pushErrorOf = (draft: Pick<Draft, 'rev' | 'pushedRev' | 'pushError'>): PushError | null =>
  draft.pushedRev !== draft.rev && draft.pushError?.rev === draft.rev ? draft.pushError : null;

export type Draft = Readonly<{
  id: string;
  collection: z.infer<typeof CollectionSchema>;
  /** 新しい記事で、まだ一度も push していなければ null */
  path: string | null;
  /** push する先。null なら最初の push のときに main から作る */
  branch: string | null;
  source: string;
  rev: number;
  /** 最後に push したときの rev。rev と違えば push していない変更がある */
  pushedRev: number | null;
  /** この下書きで追加した記事。main に入るまでは URL を変えられる */
  created: boolean;
  /** 最後の自動 push の失敗 */
  pushError: PushError | null;
  updatedAt: string;
}>;

export type DraftSummary = Omit<Draft, 'source'> & Readonly<{ frontmatter: string }>;

export type Opened = Readonly<{ path: string; branch: string | null; sha: string; source: string }>;

export type RunState = 'waiting' | 'running' | 'success' | 'failure';

export type PreviewStatus = Readonly<{
  pull: (PullRequest & Readonly<{ state: 'open' | 'closed' | 'merged' }>) | null;
  preview: Readonly<{ state: RunState; url: string | null; logUrl: string | null }> | null;
}>;

export type DeployStatus = Readonly<{ state: RunState; logUrl: string | null }>;

export type PushResult = Readonly<{ draft: Draft; pull: PullRequest }>;
export type PublishResult = Readonly<{ sha: string; pull: PullRequest }>;

export type Session = Readonly<{ configured: boolean; login: string | null }>;

export type ErrorCode =
  | 'unauthorized'
  | 'invalid'
  | 'conflict'
  | 'not_found'
  | 'github'
  | 'stale_draft'
  | 'not_mergeable';
export type ErrorBody = Readonly<{ code: ErrorCode; message: string }>;

/** 接続先に main を選んだときは null にする。main へ直接 push する経路は作らない */
export const BranchSchema = z.string().min(1).max(200)
  .regex(/^[\w][\w./-]*$/, 'ブランチ名が正しくありません')
  .refine((v) => v !== 'main' && !v.includes('..'), 'main へは直接 push できません');

const SourceSchema = z.string().max(1_500_000);

export const CreateDraftSchema = z.union([
  z.object({
    collection: CollectionSchema,
    path: z.null(),
    branch: BranchSchema.nullable(),
    baseSha: z.null(),
    source: SourceSchema,
  }),
  z.object({
    collection: CollectionSchema,
    path: ContentPathSchema,
    branch: BranchSchema.nullable(),
    baseSha: z.string().regex(/^[0-9a-f]{40}$/),
    source: SourceSchema,
  }),
]);
export type CreateDraft = z.infer<typeof CreateDraftSchema>;

export const SaveDraftSchema = z.object({ source: SourceSchema, rev: z.number().int() });
export const PushSchema = z.object({ rev: z.number().int(), overwrite: z.boolean().default(false) });
