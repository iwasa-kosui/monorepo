import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';

import type { PlacesResponse } from '../src/domain/place.ts';
import { PlacesRepository, PlacesStore } from './places-store.ts';
import type { SqlLike } from './submission-repository.ts';

const sqlite = (): SqlLike => {
  const db = new DatabaseSync(':memory:');
  return {
    exec: (query, ...bindings) => {
      const stmt = db.prepare(query);
      const rows = /^\s*SELECT/i.test(query)
        ? stmt.all(...(bindings as never[]))
        : (stmt.run(...(bindings as never[])), []);
      return { toArray: () => rows as Record<string, unknown>[] };
    },
  };
};

const data = (fetchedAt: string): PlacesResponse => ({ fetchedAt, places: [] });

describe('PlacesRepository', () => {
  it('取得したデータを置き、圧縮したまま読み戻せる', async () => {
    const repo = new PlacesRepository(sqlite(), async () => data('2026-12-06T00:00:00.000Z'));
    expect(await repo.read()).toBeUndefined();
    await repo.refresh('v1');
    const stored = await repo.read();
    expect(stored?.fetchedAt).toBe('2026-12-06T00:00:00.000Z');
    expect(JSON.parse(stored!.body)).toEqual(data('2026-12-06T00:00:00.000Z'));
  });

  it('取り直すと置き換わる', async () => {
    let n = 0;
    const repo = new PlacesRepository(sqlite(), async () => data(`2026-12-0${++n}T00:00:00.000Z`));
    await repo.refresh('v1');
    await repo.refresh('v1');
    expect((await repo.read())?.fetchedAt).toBe('2026-12-02T00:00:00.000Z');
  });

  it('同時に取り直しても問い合わせは 1 回', async () => {
    const load = vi.fn(async () => data('2026-12-06T00:00:00.000Z'));
    const repo = new PlacesRepository(sqlite(), load);
    await Promise.all([repo.refresh('v1'), repo.refresh('v1'), repo.refresh('v1')]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('取り直しに失敗しても前のデータは残る', async () => {
    let fail = false;
    const repo = new PlacesRepository(sqlite(), async () => {
      if (fail) throw new Error('overpass down');
      return data('2026-12-06T00:00:00.000Z');
    });
    await repo.refresh('v1');
    fail = true;
    await expect(repo.refresh('v1')).rejects.toThrow('overpass down');
    expect((await repo.read())?.fetchedAt).toBe('2026-12-06T00:00:00.000Z');
  });
});

describe('PlacesRepository の版', () => {
  it('取り直したときの版を残す', async () => {
    const repo = new PlacesRepository(sqlite(), async () => data('2026-12-06T00:00:00.000Z'));
    await repo.refresh('v1');
    expect((await repo.read())?.version).toBe('v1');
    await repo.refresh('v2');
    expect((await repo.read())?.version).toBe('v2');
  });

  it('版の列が無い古い表にも列を足して読める', async () => {
    const sql = sqlite();
    sql.exec(
      'CREATE TABLE places (id INTEGER PRIMARY KEY CHECK (id = 1), body TEXT NOT NULL, fetched_at TEXT NOT NULL)',
    );
    const repo = new PlacesRepository(sql, async () => data('2026-12-06T00:00:00.000Z'));
    await repo.refresh('v1');
    expect((await repo.read())?.version).toBe('v1');
    // 2 回目に作っても列の追加で失敗しない
    expect(() => new PlacesRepository(sql, async () => data('x'))).not.toThrow();
  });
});

describe('PlacesStore', () => {
  const store = (sql: SqlLike, version: string, load: () => Promise<PlacesResponse>) => {
    const alarms: number[] = [];
    let alarm: number | null = null;
    const state = {
      storage: {
        sql,
        getAlarm: async () => alarm,
        setAlarm: async (t: number) => {
          alarm = t;
          alarms.push(t);
        },
      },
      blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(),
    };
    return { s: new PlacesStore(state, { CF_VERSION_METADATA: { id: version } }, load), alarms };
  };

  it('前の版のデータは返しつつ、すぐ取り直すアラームを置く', async () => {
    const sql = sqlite();
    const old = store(sql, 'v1', async () => data('2026-12-01T00:00:00.000Z'));
    await old.s.fetch(new Request('https://places/places'));

    const next = store(sql, 'v2', async () => data('2026-12-06T00:00:00.000Z'));
    const before = Date.now();
    const res = await next.s.fetch(new Request('https://places/places'));
    expect(res.headers.get('x-fetched-at')).toBe('2026-12-01T00:00:00.000Z');
    expect(next.alarms).toHaveLength(1);
    expect(next.alarms[0]).toBeLessThanOrEqual(Date.now());
    expect(next.alarms[0]).toBeGreaterThanOrEqual(before);

    // 続けて来ても、アラームを置き直さない
    await next.s.fetch(new Request('https://places/places'));
    expect(next.alarms).toHaveLength(1);

    await next.s.alarm();
    const after = await next.s.fetch(new Request('https://places/places'));
    expect(after.headers.get('x-fetched-at')).toBe('2026-12-06T00:00:00.000Z');
  });
});
