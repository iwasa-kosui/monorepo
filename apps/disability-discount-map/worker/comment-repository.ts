import { Comment, REPORT_THRESHOLD } from '../src/domain/comment.ts';

/** Durable Object の ctx.storage.sql と同じ形（テストでは node:sqlite で代用する） */
export type SqlLike = Readonly<{
  exec: (query: string, ...bindings: unknown[]) => { toArray: () => Record<string, unknown>[] };
}>;

/** 1 つの場所について返すコメントの数 */
const MAX_LIST = 100;

/**
 * 投稿機能で使っていた submissions・reports の表は、この Durable Object に残っているが、もう読み書きしない
 */
export const migrate = (sql: SqlLike): void => {
  sql.exec(`CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    place_id TEXT NOT NULL,
    body TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0
  )`);
  sql.exec('CREATE INDEX IF NOT EXISTS comments_by_place ON comments (place_id, created_at)');
  sql.exec('CREATE INDEX IF NOT EXISTS comments_by_ip ON comments (ip_hash, created_at)');
  sql.exec(`CREATE TABLE IF NOT EXISTS comment_reports (
    comment_id TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (comment_id, ip_hash)
  )`);
};

const exists = (sql: SqlLike, id: string): boolean =>
  sql.exec('SELECT 1 FROM comments WHERE id = ?', id).toArray().length > 0;

export const CommentRepository = {
  /** その場所のコメントを新しい順に返す */
  listByPlace: (sql: SqlLike, placeId: string): Comment[] =>
    sql
      .exec(
        `SELECT body FROM comments WHERE place_id = ? AND hidden = 0 ORDER BY created_at DESC LIMIT ${MAX_LIST}`,
        placeId,
      )
      .toArray()
      .flatMap((row) => {
        const parsed = Comment.schema.safeParse(JSON.parse(String(row['body'])));
        return parsed.success ? [parsed.data] : [];
      }),

  /** 同じ人（IP のハッシュ）が since からコメントした件数 */
  countRecentByIp: (sql: SqlLike, ipHash: string, since: Date): number => {
    const row = sql
      .exec('SELECT COUNT(*) AS n FROM comments WHERE ip_hash = ? AND created_at >= ?', ipHash, since.toISOString())
      .toArray()[0];
    return Number(row?.['n'] ?? 0);
  },

  insert: (sql: SqlLike, comment: Comment, ipHash: string): void => {
    sql.exec(
      'INSERT INTO comments (id, place_id, body, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      comment.id,
      comment.placeId,
      JSON.stringify(comment),
      ipHash,
      comment.createdAt,
    );
  },

  /** 通報する。しきい値に達したら非表示にする。コメントが無ければ false */
  report: (sql: SqlLike, id: string, ipHash: string, now: Date): boolean => {
    if (!exists(sql, id)) return false;
    sql.exec(
      'INSERT OR IGNORE INTO comment_reports (comment_id, ip_hash, created_at) VALUES (?, ?, ?)',
      id,
      ipHash,
      now.toISOString(),
    );
    const n = Number(
      sql.exec('SELECT COUNT(*) AS n FROM comment_reports WHERE comment_id = ?', id).toArray()[0]?.['n'] ?? 0,
    );
    if (n >= REPORT_THRESHOLD) sql.exec('UPDATE comments SET hidden = 1 WHERE id = ?', id);
    return true;
  },

  remove: (sql: SqlLike, id: string): boolean => {
    if (!exists(sql, id)) return false;
    sql.exec('DELETE FROM comment_reports WHERE comment_id = ?', id);
    sql.exec('DELETE FROM comments WHERE id = ?', id);
    return true;
  },
} as const;
