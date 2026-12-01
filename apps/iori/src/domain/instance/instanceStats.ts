import type { Agg } from '../aggregate/index.ts';

export type InstanceStats = Readonly<{
  userCount: number;
  activeUserCountMonth: number;
  activeUserCountHalfYear: number;
  localPostCount: number;
  domainCount: number;
}>;

export type InstanceStatsResolver = Agg.Resolver<void, InstanceStats>;
