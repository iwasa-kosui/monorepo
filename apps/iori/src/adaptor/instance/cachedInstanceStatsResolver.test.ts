import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import type {
  InstanceStats,
  InstanceStatsResolver,
  InstanceStatsSnapshot,
  InstanceStatsSnapshotStore,
} from '../../domain/instance/instanceStats.ts';
import { Instant } from '../../domain/instant/instant.ts';
import { createCachedInstanceStatsResolver, INSTANCE_STATS_FRESH_MS } from './cachedInstanceStatsResolver.ts';

const T0 = Instant.orThrow(Date.UTC(2026, 5, 30, 12));
const statsOf = (userCount: number): InstanceStats => ({
  userCount,
  activeUserCountMonth: 0,
  activeUserCountHalfYear: 0,
  localPostCount: 0,
  domainCount: 0,
});

const setup = () => {
  let current = T0;
  let snapshot: InstanceStatsSnapshot | undefined;
  let readFailure: Error | undefined;
  const pending: Promise<unknown>[] = [];
  const store: InstanceStatsSnapshotStore = {
    get: async () => {
      if (readFailure !== undefined) throw readFailure;
      return snapshot;
    },
    put: async (next) => {
      snapshot = next;
    },
  };
  const count = vi.fn<() => Promise<InstanceStats>>();
  const inner: InstanceStatsResolver = { resolve: async () => RA.ok(await count()) };
  const resolver = createCachedInstanceStatsResolver(inner, store, () => current, (promise) => pending.push(promise));
  const resolve = async () => {
    const result = await resolver.resolve();
    await Promise.all(pending.splice(0));
    return result.val;
  };
  const advance = (ms: number) => {
    current = Instant.orThrow(current + ms);
  };
  const failReads = (error: Error) => {
    readFailure = error;
  };
  return { count, resolve, advance, failReads, stored: () => snapshot };
};

describe('createCachedInstanceStatsResolver', () => {
  it('1時間以内は数え直さず、保存した値を返す', async () => {
    const { count, resolve, advance } = setup();
    count.mockResolvedValueOnce(statsOf(1)).mockResolvedValueOnce(statsOf(2));

    const first = await resolve();
    advance(INSTANCE_STATS_FRESH_MS);
    const second = await resolve();

    expect([first.userCount, second.userCount, count.mock.calls.length]).toEqual([1, 1, 1]);
  });

  it('1時間を過ぎたら数え直し、新しい値を保存する', async () => {
    const { count, resolve, advance, stored } = setup();
    count.mockResolvedValueOnce(statsOf(1)).mockResolvedValueOnce(statsOf(2));

    await resolve();
    advance(INSTANCE_STATS_FRESH_MS + 1);
    const second = await resolve();

    expect([second.userCount, count.mock.calls.length, stored()?.stats.userCount]).toEqual([2, 2, 2]);
  });

  it('数え直しに失敗したとき、古い値があればそれを返す', async () => {
    const { count, resolve, advance } = setup();
    count.mockResolvedValueOnce(statsOf(1)).mockRejectedValueOnce(new Error('D1 unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await resolve();
    advance(INSTANCE_STATS_FRESH_MS + 1);

    expect((await resolve()).userCount).toBe(1);
  });

  it('数え直しに失敗し、古い値も無いとき、例外をそのまま投げる', async () => {
    const { count, resolve } = setup();
    count.mockRejectedValueOnce(new Error('D1 unavailable'));

    await expect(resolve()).rejects.toThrow('D1 unavailable');
  });

  it('保存値の読み出しが例外を投げても、数え直した値を返す', async () => {
    const { count, resolve, failReads } = setup();
    count.mockResolvedValueOnce(statsOf(3));
    failReads(new Error('KV unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect((await resolve()).userCount).toBe(3);
  });
});
