import type { Draft, DraftSummary, PushError } from '../shared/api.ts';
import type { Collection } from '../shared/content.ts';
import { splitSource } from '../shared/content.ts';

/** Durable Object の SQLite のうち、使う部分だけの型。テストでは node:sqlite で置き換える */
export type Sql = Readonly<
  {
    exec: (
      query: string,
      ...bindings: (string | number | null | ArrayBuffer)[]
    ) => { toArray: () => Record<string, unknown>[] };
  }
>;

export type StoredDraft = Draft & Readonly<{ baseSha: string | null }>;
export type AppCredentials = Readonly<{ slug: string; clientId: string; clientSecret: string }>;
export type StoredSession = Readonly<{
  login: string;
  accessToken: string;
  accessExpiresAt: number | null;
  refreshToken: string | null;
  expiresAt: number;
}>;
export type StoredImage = Readonly<{ name: string; type: string; bytes: Uint8Array }>;

const toDraft = (row: Record<string, unknown>): StoredDraft => ({
  id: row.id as string,
  collection: row.collection as Collection,
  path: row.path as string | null,
  branch: row.branch as string | null,
  baseSha: row.base_sha as string | null,
  source: row.source as string,
  rev: row.rev as number,
  pushedRev: row.pushed_rev as number | null,
  created: row.created === 1,
  pushError: row.push_error === null ? null : JSON.parse(row.push_error as string) as PushError,
  updatedAt: row.updated_at as string,
});

export type Store = ReturnType<typeof createStore>;

export const createStore = (sql: Sql) => {
  for (
    const statement of [
      'CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS sessions (id_hash TEXT PRIMARY KEY, data TEXT NOT NULL, expires_at INTEGER NOT NULL)',
      `CREATE TABLE IF NOT EXISTS drafts (
        id TEXT PRIMARY KEY, collection TEXT NOT NULL, path TEXT, branch TEXT, base_sha TEXT,
        source TEXT NOT NULL, rev INTEGER NOT NULL, pushed_rev INTEGER, updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS images (
        name TEXT PRIMARY KEY, type TEXT NOT NULL, bytes BLOB NOT NULL, created_at INTEGER NOT NULL
      )`,
      'CREATE TABLE IF NOT EXISTS frontmatters (oid TEXT PRIMARY KEY, frontmatter TEXT NOT NULL)',
    ]
  ) sql.exec(statement);
  // 先に作られた表には、あとから増えた列がない
  const columns = new Set(sql.exec('PRAGMA table_info(drafts)').toArray().map((row) => row.name));
  if (!columns.has('created')) sql.exec('ALTER TABLE drafts ADD COLUMN created INTEGER NOT NULL DEFAULT 0');
  if (!columns.has('push_error')) sql.exec('ALTER TABLE drafts ADD COLUMN push_error TEXT');

  const one = (query: string, ...bindings: (string | number | null)[]) => sql.exec(query, ...bindings).toArray()[0];

  return {
    app: (): AppCredentials | null => {
      const row = one('SELECT value FROM config WHERE key = ?', 'github_app');
      return row ? JSON.parse(row.value as string) as AppCredentials : null;
    },
    saveApp: (app: AppCredentials): void => {
      sql.exec('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)', 'github_app', JSON.stringify(app));
      // 前の App で作ったトークンは更新できない
      sql.exec('DELETE FROM sessions');
    },

    session: (idHash: string, now: number): StoredSession | null => {
      const row = one('SELECT data FROM sessions WHERE id_hash = ? AND expires_at > ?', idHash, now);
      return row ? JSON.parse(row.data as string) as StoredSession : null;
    },
    /** 画面を閉じたあとの push に使う、いちばん新しいログイン */
    latestSession: (now: number): Readonly<{ idHash: string; session: StoredSession }> | null => {
      const row = one('SELECT id_hash, data FROM sessions WHERE expires_at > ? ORDER BY expires_at DESC LIMIT 1', now);
      return row ? { idHash: row.id_hash as string, session: JSON.parse(row.data as string) as StoredSession } : null;
    },
    saveSession: (idHash: string, session: StoredSession): void => {
      sql.exec(
        'INSERT OR REPLACE INTO sessions (id_hash, data, expires_at) VALUES (?, ?, ?)',
        idHash,
        JSON.stringify(session),
        session.expiresAt,
      );
    },
    deleteSession: (idHash: string): void => void sql.exec('DELETE FROM sessions WHERE id_hash = ?', idHash),
    deleteExpiredSessions: (now: number): void => void sql.exec('DELETE FROM sessions WHERE expires_at <= ?', now),

    drafts: (): DraftSummary[] =>
      sql.exec('SELECT * FROM drafts ORDER BY updated_at DESC').toArray().map(toDraft)
        .map(({ source, baseSha: _, ...draft }) => ({ ...draft, frontmatter: splitSource(source).frontmatter })),
    draft: (id: string): StoredDraft | null => {
      const row = one('SELECT * FROM drafts WHERE id = ?', id);
      return row ? toDraft(row) : null;
    },
    draftFor: (path: string, branch: string | null): StoredDraft | null => {
      const row = one('SELECT * FROM drafts WHERE path = ? AND branch IS ?', path, branch);
      return row ? toDraft(row) : null;
    },
    saveDraft: (draft: StoredDraft): void => {
      sql.exec(
        `INSERT OR REPLACE INTO drafts (id, collection, path, branch, base_sha, source, rev, pushed_rev, updated_at, created, push_error)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        draft.id,
        draft.collection,
        draft.path,
        draft.branch,
        draft.baseSha,
        draft.source,
        draft.rev,
        draft.pushedRev,
        draft.updatedAt,
        draft.created ? 1 : 0,
        draft.pushError === null ? null : JSON.stringify(draft.pushError),
      );
    },
    deleteDraft: (id: string): void => void sql.exec('DELETE FROM drafts WHERE id = ?', id),

    image: (name: string): StoredImage | null => {
      const row = one('SELECT * FROM images WHERE name = ?', name);
      return row
        ? { name, type: row.type as string, bytes: new Uint8Array(row.bytes as ArrayBuffer) }
        : null;
    },
    saveImage: (image: StoredImage, now: number): void => {
      sql.exec(
        'INSERT OR REPLACE INTO images (name, type, bytes, created_at) VALUES (?, ?, ?, ?)',
        image.name,
        image.type,
        image.bytes.slice().buffer,
        now,
      );
    },
    /** どの下書きにも使われていない古い画像を消す */
    deleteUnusedImages: (before: number): void =>
      void sql.exec(
        `DELETE FROM images WHERE created_at < ?
         AND NOT EXISTS (SELECT 1 FROM drafts WHERE instr(drafts.source, images.name) > 0)`,
        before,
      ),

    frontmatters: (): Map<string, string> =>
      new Map(sql.exec('SELECT * FROM frontmatters').toArray().map((r) => [r.oid as string, r.frontmatter as string])),
    saveFrontmatter: (oid: string, frontmatter: string): void =>
      void sql.exec('INSERT OR REPLACE INTO frontmatters (oid, frontmatter) VALUES (?, ?)', oid, frontmatter),
  };
};
