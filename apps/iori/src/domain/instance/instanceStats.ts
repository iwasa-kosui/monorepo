import type { Agg } from '../aggregate/index.ts';
import type { Instant } from '../instant/instant.ts';

export type InstanceStats = Readonly<{
  userCount: number;
  activeUserCountMonth: number;
  activeUserCountHalfYear: number;
  localPostCount: number;
  domainCount: number;
}>;

export type InstanceStatsResolver = Agg.Resolver<void, InstanceStats>;

export type InstanceStatsSnapshot = Readonly<{
  stats: InstanceStats;
  computedAt: Instant;
}>;

export type InstanceStatsSnapshotStore = Readonly<{
  get: () => Promise<InstanceStatsSnapshot | undefined>;
  put: (snapshot: InstanceStatsSnapshot) => Promise<void>;
}>;
