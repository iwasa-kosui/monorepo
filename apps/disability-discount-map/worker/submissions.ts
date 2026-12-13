import { SubmissionInputSchema } from '../src/domain/submission.ts';

type Fetcher = Readonly<{ fetch: (request: Request) => Promise<Response> }>;

export type SubmissionsEnv = Readonly<{
  SUBMISSIONS?: Readonly<{
    idFromName: (name: string) => unknown;
    get: (id: never) => Fetcher;
  }>;
  SUBMIT_RATE_LIMIT?: Readonly<{ limit: (opts: { key: string }) => Promise<{ success: boolean }> }>;
  /** 管理者が投稿を消すためのトークン（wrangler secret put ADMIN_TOKEN） */
  ADMIN_TOKEN?: string;
}>;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

const MAX_BODY_BYTES = 4096;

/** IP をそのまま残さないよう、ハッシュにしてから DO に渡す */
export const hashIp = async (request: Request): Promise<string> => {
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`disability-discount-map:${ip}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
};

const timingSafeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const isSameOrigin = (request: Request): boolean => {
  const origin = request.headers.get('origin');
  return origin === null || origin === new URL(request.url).origin;
};

export const handleSubmissions = async (request: Request, env: SubmissionsEnv): Promise<Response> => {
  const ns = env.SUBMISSIONS;
  if (!ns) return json({ error: '投稿機能は準備中です' }, 503);
  const store = ns.get(ns.idFromName('global') as never);
  const { pathname } = new URL(request.url);
  const internal = (path: string, init?: RequestInit & { ipHash?: string }) =>
    store.fetch(
      new Request(`https://store${path}`, {
        ...init,
        headers: { 'content-type': 'application/json', ...(init?.ipHash ? { 'x-ip-hash': init.ipHash } : {}) },
      }),
    );

  if (pathname === '/api/submissions') {
    if (request.method === 'GET') {
      const res = await internal('/list');
      return new Response(res.body, {
        status: res.status,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=30' },
      });
    }
    if (request.method === 'POST') {
      if (!isSameOrigin(request)) return json({ error: 'forbidden' }, 403);
      const ipHash = await hashIp(request);
      if (env.SUBMIT_RATE_LIMIT && !(await env.SUBMIT_RATE_LIMIT.limit({ key: ipHash })).success) {
        return json({ error: '短い時間に投稿しすぎです。少し待ってください' }, 429);
      }
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return json({ error: '大きすぎます' }, 413);
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        return json({ error: '入力が正しくありません' }, 400);
      }
      const parsed = SubmissionInputSchema.safeParse(raw);
      if (!parsed.success) {
        return json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ') }, 400);
      }
      const res = await internal('/create', { method: 'POST', body: JSON.stringify(parsed.data), ipHash });
      return json(await res.json(), res.status);
    }
    return json({ error: 'method not allowed' }, 405, { allow: 'GET, POST' });
  }

  const report = /^\/api\/submissions\/([0-9a-f-]{36})\/report$/.exec(pathname);
  if (report?.[1]) {
    if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405, { allow: 'POST' });
    if (!isSameOrigin(request)) return json({ error: 'forbidden' }, 403);
    const ipHash = await hashIp(request);
    if (env.SUBMIT_RATE_LIMIT && !(await env.SUBMIT_RATE_LIMIT.limit({ key: `report:${ipHash}` })).success) {
      return json({ error: 'too many requests' }, 429);
    }
    const res = await internal(`/report/${report[1]}`, { method: 'POST', ipHash });
    return json(await res.json(), res.status);
  }

  const remove = /^\/api\/submissions\/([0-9a-f-]{36})$/.exec(pathname);
  if (remove?.[1] && request.method === 'DELETE') {
    const auth = request.headers.get('authorization') ?? '';
    const token = env.ADMIN_TOKEN;
    if (!token || !timingSafeEqual(auth, `Bearer ${token}`)) return json({ error: 'unauthorized' }, 401);
    const res = await internal(`/delete/${remove[1]}`, { method: 'POST' });
    return json(await res.json(), res.status);
  }

  return json({ error: 'not found' }, 404);
};
