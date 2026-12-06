import { REPORT_THRESHOLD, Submission } from '../src/domain/submission.ts';

/** Durable Object の ctx.storage.sql と同じ形（テストでは node:sqlite で代用する） */
export type SqlLike = Readonly<{
  exec: (query: string, ...bindings: unknown[]) => { toArray: () => Record<string, unknown>[] };
}>;

const MAX_LIST = 2000;

export const migrate = (sql: SqlLike): void => {
  sql.exec(`CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0
  )`);
  sql.exec(`CREATE TABLE IF NOT EXISTS reports (
    submission_id TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (submission_id, ip_hash)
  )`);
};

export const SubmissionRepository = {
  list: (sql: SqlLike): Submission[] =>
    sql
      .exec(`SELECT body FROM submissions WHERE hidden = 0 ORDER BY created_at DESC LIMIT ${MAX_LIST}`)
      .toArray()
      .flatMap((row) => {
        const parsed = Submission.schema.safeParse(JSON.parse(String(row['body'])));
        return parsed.success ? [parsed.data] : [];
      }),

  /** 同じ人（IP のハッシュ）が 1 日に投稿できる件数 */
  countRecentByIp: (sql: SqlLike, ipHash: string, since: Date): number => {
    const row = sql
      .exec('SELECT COUNT(*) AS n FROM submissions WHERE ip_hash = ? AND created_at >= ?', ipHash, since.toISOString())
      .toArray()[0];
    return Number(row?.['n'] ?? 0);
  },

  insert: (sql: SqlLike, submission: Submission, ipHash: string): void => {
    sql.exec(
      'INSERT INTO submissions (id, body, ip_hash, created_at) VALUES (?, ?, ?, ?)',
      submission.id,
      JSON.stringify(submission),
      ipHash,
      submission.createdAt,
    );
  },

  /** 通報する。しきい値に達したら非表示にする。投稿が無ければ false */
  report: (sql: SqlLike, id: string, ipHash: string, now: Date): boolean => {
    const exists = sql.exec('SELECT 1 FROM submissions WHERE id = ?', id).toArray().length > 0;
    if (!exists) return false;
    sql.exec(
      'INSERT OR IGNORE INTO reports (submission_id, ip_hash, created_at) VALUES (?, ?, ?)',
      id,
      ipHash,
      now.toISOString(),
    );
    const n = Number(
      sql.exec('SELECT COUNT(*) AS n FROM reports WHERE submission_id = ?', id).toArray()[0]?.['n'] ?? 0,
    );
    if (n >= REPORT_THRESHOLD) sql.exec('UPDATE submissions SET hidden = 1 WHERE id = ?', id);
    return true;
  },

  remove: (sql: SqlLike, id: string): boolean => {
    const exists = sql.exec('SELECT 1 FROM submissions WHERE id = ?', id).toArray().length > 0;
    if (exists) {
      sql.exec('DELETE FROM reports WHERE submission_id = ?', id);
      sql.exec('DELETE FROM submissions WHERE id = ?', id);
    }
    return exists;
  },
} as const;
