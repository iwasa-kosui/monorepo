import type { PlacesResponse } from '../src/domain/place.ts';
import type { SqlLike } from './submission-repository.ts';

type DurableObjectStateLike = Readonly<{
  storage: Readonly<{
    sql: SqlLike;
    getAlarm: () => Promise<number | null>;
    setAlarm: (scheduledTime: number) => Promise<void>;
  }>;
  blockConcurrencyWhile: <T>(fn: () => Promise<T>) => Promise<T>;
}>;

/** この間隔で Overpass から取り直す */
export const REFRESH_MS = 6 * 60 * 60 * 1000;
/** 取り直しに失敗したら、この時間あとにもう一度試す */
const RETRY_MS = 15 * 60 * 1000;

export type Loader = () => Promise<PlacesResponse>;

// 600KB ほどの JSON を gzip して base64 の文字列で置く（SQLite の 1 行の上限 2MB に余裕を持たせる）
const gzipBase64 = async (text: string): Promise<string> => {
  const bytes = new Uint8Array(
    await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),
  );
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

const gunzipBase64 = async (data: string): Promise<string> => {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
};

/**
 * 場所のデータを 1 つだけ持つ置き場。
 * workers.dev では Cache API が効かず、毎回 Overpass に問い合わせて 1 分近くかかっていたので、
 * 取得結果をここ（SQLite）に置き、アラームで定期的に取り直す。
 */
export class PlacesRepository {
  private inflight: Promise<PlacesResponse> | undefined;

  constructor(
    private readonly sql: SqlLike,
    private readonly load: Loader,
  ) {
    sql.exec(
      'CREATE TABLE IF NOT EXISTS places (id INTEGER PRIMARY KEY CHECK (id = 1), body TEXT NOT NULL, fetched_at TEXT NOT NULL)',
    );
    // 版の列は後から足した。すでにあれば失敗するので、その失敗は無視する
    try {
      sql.exec('ALTER TABLE places ADD COLUMN version TEXT NOT NULL DEFAULT \'\'');
    } catch {
      // 列はもうある
    }
  }

  async read(): Promise<Readonly<{ body: string; fetchedAt: string; version: string }> | undefined> {
    const row = this.sql.exec('SELECT body, fetched_at, version FROM places WHERE id = 1').toArray()[0];
    if (!row) return undefined;
    return {
      body: await gunzipBase64(String(row['body'])),
      fetchedAt: String(row['fetched_at']),
      version: String(row['version']),
    };
  }

  /**
   * Overpass から取り直して置き換える。同時に呼ばれても問い合わせは 1 回にまとめる。
   * version には、このデータを作ったコードの版を残す
   */
  refresh(version: string): Promise<PlacesResponse> {
    this.inflight ??= (async () => {
      try {
        const data = await this.load();
        const body = await gzipBase64(JSON.stringify(data));
        this.sql.exec(
          'INSERT INTO places (id, body, fetched_at, version) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at, version = excluded.version',
          body,
          data.fetchedAt,
          version,
        );
        return data;
      } finally {
        this.inflight = undefined;
      }
    })();
    return this.inflight;
  }
}

export type PlacesStoreEnv = Readonly<{
  /** デプロイごとに変わる版（wrangler.jsonc の version_metadata） */
  CF_VERSION_METADATA?: Readonly<{ id: string }>;
}>;

export class PlacesStore {
  private readonly repo: PlacesRepository;
  /** 置いてあるデータをこの版で作り直す。ジャンル分けやルールを変えてデプロイしたら、すぐ取り直すため */
  private readonly version: string;
  private staleRefreshScheduled = false;

  constructor(
    private readonly state: DurableObjectStateLike,
    env: PlacesStoreEnv | undefined,
    load?: Loader,
  ) {
    this.repo = new PlacesRepository(state.storage.sql, load ?? defaultLoader);
    this.version = env?.CF_VERSION_METADATA?.id ?? 'dev';
  }

  private async ensureAlarm(): Promise<void> {
    if ((await this.state.storage.getAlarm()) === null) {
      await this.state.storage.setAlarm(Date.now() + REFRESH_MS);
    }
  }

  async fetch(_request: Request): Promise<Response> {
    let stored = await this.repo.read();
    if (!stored) {
      // 初回だけは取得を待つ（1 分近くかかる）
      try {
        const data = await this.repo.refresh(this.version);
        stored = { body: JSON.stringify(data), fetchedAt: data.fetchedAt, version: this.version };
      } catch (e) {
        console.error('initial fetch failed', e);
        return new Response(JSON.stringify({ error: 'OpenStreetMap のデータを取得できませんでした' }), {
          status: 503,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }
    }
    if (stored.version !== this.version && !this.staleRefreshScheduled) {
      // 前の版のデータは、取り直すまで（1 分ほど）そのまま返し、すぐ取り直す
      this.staleRefreshScheduled = true;
      await this.state.storage.setAlarm(Date.now());
    } else {
      await this.ensureAlarm();
    }
    return new Response(stored.body, {
      headers: { 'content-type': 'application/json; charset=utf-8', 'x-fetched-at': stored.fetchedAt },
    });
  }

  async alarm(): Promise<void> {
    try {
      await this.repo.refresh(this.version);
      await this.state.storage.setAlarm(Date.now() + REFRESH_MS);
    } catch (e) {
      console.error('refresh failed', e);
      this.staleRefreshScheduled = false;
      await this.state.storage.setAlarm(Date.now() + RETRY_MS);
    }
  }
}

// places.ts の Overpass 取得を使う（循環参照を避けるため遅延 import）
const defaultLoader: Loader = async () => (await import('./places.ts')).fetchFromOverpass();
