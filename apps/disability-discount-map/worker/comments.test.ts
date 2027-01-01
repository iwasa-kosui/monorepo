import { describe, expect, it, vi } from 'vitest';

import { type CommentsEnv, handleComments } from './comments.ts';

/** 内部の Durable Object に届いたリクエストを記録し、決まった応答を返す */
const fakeEnv = (reply: unknown = { comments: [] }, status = 200) => {
  const calls: Request[] = [];
  const env: CommentsEnv = {
    COMMENTS: {
      idFromName: () => 'id',
      get: () => ({
        fetch: async (req: Request) => {
          calls.push(req);
          return new Response(JSON.stringify(reply), { status });
        },
      }),
    },
    ADMIN_TOKEN: 'secret',
  };
  return { env, calls };
};

describe('handleComments', () => {
  it('Durable Object が無ければ 503', async () => {
    const res = await handleComments(new Request('https://example.com/api/comments?place=node/1'), {});
    expect(res.status).toBe(503);
  });

  it('GET はその場所のコメントを内部の API から返す', async () => {
    const { env, calls } = fakeEnv({ comments: [] });
    const res = await handleComments(new Request('https://example.com/api/comments?place=node%2F1'), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ comments: [] });
    expect(new URL(calls[0]?.url ?? '').searchParams.get('place')).toBe('node/1');
  });

  it('GET で場所の指定が正しくなければ 400', async () => {
    const { env, calls } = fakeEnv();
    for (const q of ['', '?place=', '?place=..%2Fx']) {
      const res = await handleComments(new Request(`https://example.com/api/comments${q}`), env);
      expect(res.status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });

  it('POST は検証してから内部の API に渡す', async () => {
    const { env, calls } = fakeEnv({ comment: {} }, 201);
    const res = await handleComments(
      new Request('https://example.com/api/comments', {
        method: 'POST',
        body: JSON.stringify({ placeId: 'node/1', body: ' 無料でした ' }),
      }),
      env,
    );
    expect(res.status).toBe(201);
    expect(await calls[0]?.json()).toEqual({ placeId: 'node/1', body: '無料でした' });
    expect(calls[0]?.headers.get('x-ip-hash')).toMatch(/^[0-9a-f]{32}$/);
  });

  it('コメントできたら管理者にメールで知らせ、通知に失敗しても成功を返す', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const comment = {
      id: '11111111-1111-4111-8111-111111111111',
      placeId: 'node/1',
      body: '無料でした',
      createdAt: '2027-01-01T00:00:00.000Z',
    };
    const send = vi.fn(async (_: unknown) => Promise.reject(new Error('x')));
    const { env } = fakeEnv({ comment }, 201);
    const tasks: Promise<unknown>[] = [];
    const res = await handleComments(
      new Request('https://example.com/api/comments', {
        method: 'POST',
        body: JSON.stringify({ placeId: 'node/1', body: '無料でした' }),
      }),
      { ...env, EMAIL: { send }, NOTIFY_TO: 'admin@example.com' },
      (t) => tasks.push(t),
    );
    expect(res.status).toBe(201);
    await Promise.all(tasks);
    const mail = send.mock.calls[0]?.[0] as { to: string; text: string };
    expect(mail.to).toBe('admin@example.com');
    expect(mail.text).toContain('無料でした');
    expect(mail.text).toContain('https://disability.kosui.me/?place=node%2F1');
    log.mockRestore();
  });

  it('POST で URL を書いたり、ほかのサイトから送ったりしたら弾く', async () => {
    const { env, calls } = fakeEnv();
    const bad = await handleComments(
      new Request('https://example.com/api/comments', {
        method: 'POST',
        body: JSON.stringify({ placeId: 'node/1', body: 'https://spam.example' }),
      }),
      env,
    );
    expect(bad.status).toBe(400);
    const cross = await handleComments(
      new Request('https://example.com/api/comments', {
        method: 'POST',
        headers: { origin: 'https://evil.example' },
        body: JSON.stringify({ placeId: 'node/1', body: 'こんにちは' }),
      }),
      env,
    );
    expect(cross.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it('短い時間に送りすぎたら 429', async () => {
    const { env } = fakeEnv();
    const res = await handleComments(
      new Request('https://example.com/api/comments', {
        method: 'POST',
        body: JSON.stringify({ placeId: 'node/1', body: 'こんにちは' }),
      }),
      { ...env, COMMENT_RATE_LIMIT: { limit: vi.fn(async () => ({ success: false })) } },
    );
    expect(res.status).toBe(429);
  });

  it('削除は管理者のトークンが要る', async () => {
    const { env, calls } = fakeEnv({ ok: true });
    const url = 'https://example.com/api/comments/11111111-1111-4111-8111-111111111111';
    const denied = await handleComments(new Request(url, { method: 'DELETE' }), env);
    expect(denied.status).toBe(401);
    const ok = await handleComments(
      new Request(url, { method: 'DELETE', headers: { authorization: 'Bearer secret' } }),
      env,
    );
    expect(ok.status).toBe(200);
    expect(new URL(calls[0]?.url ?? '').pathname).toBe('/delete/11111111-1111-4111-8111-111111111111');
  });
});
