import type { SubmissionInput } from '../domain/submission.ts';

const errorMessage = async (res: Response): Promise<string> => {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body.error === 'string') return body.error;
  } catch {
    // 本文が JSON でなければ、ステータスだけ返す
  }
  return `エラーが起きました（HTTP ${res.status}）`;
};

export const postSubmission = async (input: SubmissionInput): Promise<void> => {
  const res = await fetch('/api/submissions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await errorMessage(res));
};

export const reportSubmission = async (id: string): Promise<void> => {
  const res = await fetch(`/api/submissions/${id}/report`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res));
};
