import { Comment, CommentInputSchema } from '../src/domain/comment.ts';
import { Place } from '../src/domain/place.ts';
import { hashIp, isSameOrigin, json, type RateLimit } from './http.ts';
import { commentMail, notify, type NotifyEnv } from './notify.ts';

type Fetcher = Readonly<{ fetch: (request: Request) => Promise<Response> }>;

export type CommentsEnv =
  & NotifyEnv
  & Readonly<{
    COMMENTS?: Readonly<{
      idFromName: (name: string) => unknown;
      get: (id: never) => Fetcher;
    }>;
    COMMENT_RATE_LIMIT?: RateLimit;
    /** 管理者がコメントを消すためのトークン（wrangler secret put ADMIN_TOKEN） */
    ADMIN_TOKEN?: string;
  }>;

const MAX_BODY_BYTES = 4096;

const timingSafeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/**
 * 地図の場所ごとのコメント。
 * - GET /api/comments?place=<場所の id>: その場所のコメント（新しい順）
 * - POST /api/comments: コメントする（{ placeId, body }）
 * - POST /api/comments/:id/report: 通報する
 * - DELETE /api/comments/:id: 管理者が消す（Authorization: Bearer <ADMIN_TOKEN>）
 */
export const handleComments = async (
  request: Request,
  env: CommentsEnv,
  /** 応答を返したあとに続ける処理を渡す（ctx.waitUntil） */
  waitUntil: (task: Promise<unknown>) => void = () => {},
): Promise<Response> => {
  const ns = env.COMMENTS;
  if (!ns) return json({ error: 'コメント機能は準備中です' }, 503);
  const store = ns.get(ns.idFromName('global') as never);
  const url = new URL(request.url);
  const { pathname } = url;
  const internal = (path: string, init?: RequestInit & { ipHash?: string }) =>
    store.fetch(
      new Request(`https://store${path}`, {
        ...init,
        headers: { 'content-type': 'application/json', ...(init?.ipHash ? { 'x-ip-hash': init.ipHash } : {}) },
      }),
    );

  if (pathname === '/api/comments') {
    if (request.method === 'GET') {
      const place = Place.schema.shape.id.safeParse(url.searchParams.get('place'));
      if (!place.success) return json({ error: '場所の指定が正しくありません' }, 400);
      const res = await internal(`/list?place=${encodeURIComponent(place.data)}`);
      return json(await res.json(), res.status);
    }
    if (request.method === 'POST') {
      if (!isSameOrigin(request)) return json({ error: 'forbidden' }, 403);
      const ipHash = await hashIp(request);
      if (env.COMMENT_RATE_LIMIT && !(await env.COMMENT_RATE_LIMIT.limit({ key: ipHash })).success) {
        return json({ error: '短い時間にコメントしすぎです。少し待ってください' }, 429);
      }
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return json({ error: '長すぎます' }, 413);
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        return json({ error: '入力が正しくありません' }, 400);
      }
      const parsed = CommentInputSchema.safeParse(raw);
      if (!parsed.success) {
        return json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ') }, 400);
      }
      const res = await internal('/create', { method: 'POST', body: JSON.stringify(parsed.data), ipHash });
      const result = await res.json();
      // 通知を待たせず、通知に失敗してもコメントは成功とする
      const created = Comment.schema.safeParse((result as { comment?: unknown }).comment);
      if (res.status === 201 && created.success) waitUntil(notify(env, commentMail(created.data)));
      return json(result, res.status);
    }
    return json({ error: 'method not allowed' }, 405, { allow: 'GET, POST' });
  }

  const report = /^\/api\/comments\/([0-9a-f-]{36})\/report$/.exec(pathname);
  if (report?.[1]) {
    if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405, { allow: 'POST' });
    if (!isSameOrigin(request)) return json({ error: 'forbidden' }, 403);
    const ipHash = await hashIp(request);
    if (env.COMMENT_RATE_LIMIT && !(await env.COMMENT_RATE_LIMIT.limit({ key: `report:${ipHash}` })).success) {
      return json({ error: 'too many requests' }, 429);
    }
    const res = await internal(`/report/${report[1]}`, { method: 'POST', ipHash });
    return json(await res.json(), res.status);
  }

  const remove = /^\/api\/comments\/([0-9a-f-]{36})$/.exec(pathname);
  if (remove?.[1] && request.method === 'DELETE') {
    const auth = request.headers.get('authorization') ?? '';
    const token = env.ADMIN_TOKEN;
    if (!token || !timingSafeEqual(auth, `Bearer ${token}`)) return json({ error: 'unauthorized' }, 401);
    const res = await internal(`/delete/${remove[1]}`, { method: 'POST' });
    return json(await res.json(), res.status);
  }

  return json({ error: 'not found' }, 404);
};
