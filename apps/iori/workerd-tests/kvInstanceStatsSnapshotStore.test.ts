import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

import { createKvInstanceStatsSnapshotStore } from '../src/adaptor/instance/kvInstanceStatsSnapshotStore.ts';
import { Instant } from '../src/domain/instant/instant.ts';

const snapshot = {
  stats: { userCount: 3, activeUserCountMonth: 2, activeUserCountHalfYear: 3, localPostCount: 10, domainCount: 4 },
  computedAt: Instant.orThrow(Date.UTC(2026, 5, 30, 12)),
};

describe('createKvInstanceStatsSnapshotStore', () => {
  it('保存した集計結果を読み戻す', async () => {
    const store = createKvInstanceStatsSnapshotStore(env.FEDIFY_KV);

    await store.put(snapshot);

    expect(await store.get()).toEqual(snapshot);
  });

  it('形の合わない値が入っているとき、集計結果が無いものとして扱う', async () => {
    const store = createKvInstanceStatsSnapshotStore(env.FEDIFY_KV);
    await store.put(snapshot);
    await env.FEDIFY_KV.put('iori:instance-stats', JSON.stringify({ stats: { userCount: 'many' } }));

    expect(await store.get()).toBeUndefined();
  });
});
