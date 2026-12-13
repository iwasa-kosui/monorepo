import { type Comment, type CommentInput, CommentSchema, CommentsResponseSchema } from '../domain/comment.ts';

const errorMessage = async (res: Response): Promise<string> => {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body.error === 'string') return body.error;
  } catch {
    // 本文が JSON でなければ、ステータスだけ返す
  }
  return `エラーが起きました（HTTP ${res.status}）`;
};

export const fetchComments = async (placeId: string): Promise<readonly Comment[]> => {
  const res = await fetch(`/api/comments?place=${encodeURIComponent(placeId)}`);
  if (!res.ok) throw new Error(await errorMessage(res));
  return CommentsResponseSchema.parse(await res.json()).comments;
};

export const postComment = async (input: CommentInput): Promise<Comment> => {
  const res = await fetch('/api/comments', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  const body = (await res.json()) as { comment?: unknown };
  return CommentSchema.parse(body.comment);
};

export const reportComment = async (id: string): Promise<void> => {
  const res = await fetch(`/api/comments/${id}/report`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res));
};
