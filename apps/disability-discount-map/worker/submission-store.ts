import { Submission, SubmissionInputSchema } from '../src/domain/submission.ts';
import { migrate, type SqlLike, SubmissionRepository } from './submission-repository.ts';

type DurableObjectStateLike = Readonly<{
  storage: Readonly<{ sql: SqlLike }>;
  blockConcurrencyWhile: <T>(fn: () => Promise<T>) => Promise<T>;
}>;

/** 1 日に同じ人が投稿できる件数 */
const DAILY_LIMIT_PER_IP = 10;

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

/**
 * 投稿をまとめて持つ Durable Object（SQLite）。インスタンスは 1 つだけ使う。
 * Worker からだけ呼ばれる内部 API なので、入力は Worker 側でも検証している。
 */
export class SubmissionStore {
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
      return json({ submissions: SubmissionRepository.list(this.sql) });
    }

    if (request.method === 'POST' && url.pathname === '/create') {
      const parsed = SubmissionInputSchema.safeParse(await request.json());
      if (!parsed.success) return json({ error: '入力が正しくありません' }, 400);
      const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      if (SubmissionRepository.countRecentByIp(this.sql, ipHash, since) >= DAILY_LIMIT_PER_IP) {
        return json({ error: '今日はこれ以上投稿できません' }, 429);
      }
      const submission = Submission.create(parsed.data, crypto.randomUUID(), now);
      SubmissionRepository.insert(this.sql, submission, ipHash);
      return json({ submission }, 201);
    }

    const report = /^\/report\/([0-9a-f-]{36})$/.exec(url.pathname);
    if (request.method === 'POST' && report?.[1]) {
      return SubmissionRepository.report(this.sql, report[1], ipHash, now)
        ? json({ ok: true })
        : json({ error: 'not found' }, 404);
    }

    const remove = /^\/delete\/([0-9a-f-]{36})$/.exec(url.pathname);
    if (request.method === 'POST' && remove?.[1]) {
      return SubmissionRepository.remove(this.sql, remove[1]) ? json({ ok: true }) : json({ error: 'not found' }, 404);
    }

    return json({ error: 'not found' }, 404);
  }
}
