import { Comment, CommentInputSchema } from '../src/domain/comment.ts';
import { CommentRepository, migrate, type SqlLike } from './comment-repository.ts';

type DurableObjectStateLike = Readonly<{
  storage: Readonly<{ sql: SqlLike }>;
  blockConcurrencyWhile: <T>(fn: () => Promise<T>) => Promise<T>;
}>;

/** 1 日に同じ人がコメントできる件数 */
const DAILY_LIMIT_PER_IP = 20;

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

/**
 * コメントをまとめて持つ Durable Object（SQLite）。インスタンスは 1 つだけ使う。
 * 投稿機能の SubmissionStore の名前を変えたもの（wrangler.jsonc の migrations）。
 * Worker からだけ呼ばれる内部 API なので、入力は Worker 側でも検証している。
 */
export class CommentStore {
  private readonly sql: SqlLike;

  constructor(state: DurableObjectStateLike, _env: unknown) {
    this.sql = state.storage.sql;
    void state.blockConcurrencyWhile(async () => migrate(this.sql));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const ipHash = request.headers.get('x-ip-hash') ?? 'unknown';
    const now = new Date();

    if (request.method === 'GET' && url.pathname === '/list') {
      return json({ comments: CommentRepository.listByPlace(this.sql, url.searchParams.get('place') ?? '') });
    }

    if (request.method === 'POST' && url.pathname === '/create') {
      const parsed = CommentInputSchema.safeParse(await request.json());
      if (!parsed.success) return json({ error: '入力が正しくありません' }, 400);
      const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      if (CommentRepository.countRecentByIp(this.sql, ipHash, since) >= DAILY_LIMIT_PER_IP) {
        return json({ error: '今日はこれ以上コメントできません' }, 429);
      }
      const comment = Comment.create(parsed.data, crypto.randomUUID(), now);
      CommentRepository.insert(this.sql, comment, ipHash);
      return json({ comment }, 201);
    }

    const report = /^\/report\/([0-9a-f-]{36})$/.exec(url.pathname);
    if (request.method === 'POST' && report?.[1]) {
      return CommentRepository.report(this.sql, report[1], ipHash, now)
        ? json({ ok: true })
        : json({ error: 'not found' }, 404);
    }

    const remove = /^\/delete\/([0-9a-f-]{36})$/.exec(url.pathname);
    if (request.method === 'POST' && remove?.[1]) {
      return CommentRepository.remove(this.sql, remove[1]) ? json({ ok: true }) : json({ error: 'not found' }, 404);
    }

    return json({ error: 'not found' }, 404);
  }
}
