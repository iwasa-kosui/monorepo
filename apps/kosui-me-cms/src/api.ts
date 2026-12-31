import type {
  ArticleSummary,
  CreateDraft,
  DeployStatus,
  Draft,
  DraftSummary,
  ErrorBody,
  ErrorCode,
  Opened,
  PreviewStatus,
  PublishResult,
  PullRequest,
  PushResult,
  Session,
} from '../shared/api.ts';

export class ApiError extends Error {
  readonly code: ErrorCode | 'offline';
  constructor(code: ErrorCode | 'offline', message: string) {
    super(message);
    this.code = code;
  }
}

const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      ...(body === undefined
        ? {}
        : body instanceof Blob
        ? { body }
        : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    });
  } catch {
    throw new ApiError('offline', '通信できません。電波のよい場所でやり直してください');
  }
  if (response.status === 204) return undefined as T;
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = result as ErrorBody | null;
    if (error?.code === 'unauthorized') window.dispatchEvent(new Event('cms:unauthorized'));
    throw new ApiError(error?.code ?? 'github', error?.message ?? 'サーバーでエラーが起きました');
  }
  return result as T;
};

const query = (params: Record<string, string | null>): string =>
  new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => e[1] !== null)).toString();

export const api = {
  session: () => request<Session>('GET', '/api/session'),
  logout: () => request<void>('POST', '/auth/logout'),
  pulls: () => request<PullRequest[]>('GET', '/api/pulls'),
  articles: (branch: string | null) => request<ArticleSummary[]>('GET', `/api/articles?${query({ branch })}`),
  article: (path: string, branch: string | null) =>
    request<{ draft: Draft } | { opened: Opened }>('GET', `/api/article?${query({ path, branch })}`),
  drafts: () => request<DraftSummary[]>('GET', '/api/drafts'),
  draft: (id: string) => request<Draft>('GET', `/api/drafts/${id}`),
  draftState: (id: string) => request<Draft>('GET', `/api/drafts/${id}/state`),
  createDraft: (input: CreateDraft) => request<Draft>('POST', '/api/drafts', input),
  saveDraft: (id: string, input: Readonly<{ source: string; rev: number }>) =>
    request<Draft>('PUT', `/api/drafts/${id}`, input),
  deleteDraft: (id: string) => request<void>('DELETE', `/api/drafts/${id}`),
  push: (id: string, input: Readonly<{ rev: number; overwrite: boolean }>) =>
    request<PushResult>('POST', `/api/drafts/${id}/push`, input),
  publish: (id: string, input: Readonly<{ rev: number; overwrite: boolean }>) =>
    request<PublishResult>('POST', `/api/drafts/${id}/publish`, input),
  preview: (branch: string) => request<PreviewStatus>('GET', `/api/preview?${query({ branch })}`),
  deploy: (sha: string) => request<DeployStatus>('GET', `/api/deploy?${query({ sha })}`),
  uploadImage: (image: Blob) => request<{ path: string }>('POST', '/api/images', image),
};

export const messageOf = (error: unknown): string => error instanceof Error ? error.message : 'エラーが起きました';
