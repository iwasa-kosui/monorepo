import { RA } from '@iwasa-kosui/result';

import type { InstanceStatsResolver, InstanceStatsSnapshotStore } from '../../domain/instance/instanceStats.ts';
import type { Instant } from '../../domain/instant/instant.ts';

export const INSTANCE_STATS_FRESH_MS = 60 * 60 * 1000;

export const createCachedInstanceStatsResolver = (
  inner: InstanceStatsResolver,
  store: InstanceStatsSnapshotStore,
  now: () => Instant,
  waitUntil: (promise: Promise<unknown>) => void,
): InstanceStatsResolver => ({
  resolve: async () => {
    const cached = await store.get().catch((error: unknown) => {
      console.error('Instance stats cache read failed.', error instanceof Error ? error.message : typeof error);
      return undefined;
    });
    if (cached !== undefined && now() - cached.computedAt <= INSTANCE_STATS_FRESH_MS) {
      return RA.ok(cached.stats);
    }
    try {
      const { val: stats } = await inner.resolve();
      waitUntil(
        store.put({ stats, computedAt: now() }).catch((error: unknown) =>
          console.error('Instance stats cache write failed.', error instanceof Error ? error.message : typeof error)
        ),
      );
      return RA.ok(stats);
    } catch (error) {
      if (cached === undefined) throw error;
      console.error(
        'Instance stats recount failed; serving stale stats.',
        error instanceof Error ? error.message : typeof error,
      );
      return RA.ok(cached.stats);
    }
  },
});
