import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';

import type { PlacesResponse } from '../src/domain/place.ts';
import { PlacesRepository } from './places-store.ts';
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
    await repo.refresh();
    const stored = await repo.read();
    expect(stored?.fetchedAt).toBe('2026-12-06T00:00:00.000Z');
    expect(JSON.parse(stored!.body)).toEqual(data('2026-12-06T00:00:00.000Z'));
  });

  it('取り直すと置き換わる', async () => {
    let n = 0;
    const repo = new PlacesRepository(sqlite(), async () => data(`2026-12-0${++n}T00:00:00.000Z`));
    await repo.refresh();
    await repo.refresh();
    expect((await repo.read())?.fetchedAt).toBe('2026-12-02T00:00:00.000Z');
  });

  it('同時に取り直しても問い合わせは 1 回', async () => {
    const load = vi.fn(async () => data('2026-12-06T00:00:00.000Z'));
    const repo = new PlacesRepository(sqlite(), load);
    await Promise.all([repo.refresh(), repo.refresh(), repo.refresh()]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('取り直しに失敗しても前のデータは残る', async () => {
    let fail = false;
    const repo = new PlacesRepository(sqlite(), async () => {
      if (fail) throw new Error('overpass down');
      return data('2026-12-06T00:00:00.000Z');
    });
    await repo.refresh();
    fail = true;
    await expect(repo.refresh()).rejects.toThrow('overpass down');
    expect((await repo.read())?.fetchedAt).toBe('2026-12-06T00:00:00.000Z');
  });
});
