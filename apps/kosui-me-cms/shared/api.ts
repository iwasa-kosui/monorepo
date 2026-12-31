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

export type ErrorCode = 'unauthorized' | 'invalid' | 'conflict' | 'not_found' | 'github' | 'stale_draft' | 'not_mergeable';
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
