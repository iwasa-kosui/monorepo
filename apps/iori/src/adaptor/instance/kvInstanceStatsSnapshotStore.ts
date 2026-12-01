import type { KVNamespace } from '@cloudflare/workers-types';
import z from 'zod/v4';

import type { InstanceStatsSnapshot, InstanceStatsSnapshotStore } from '../../domain/instance/instanceStats.ts';
import { Instant } from '../../domain/instant/instant.ts';

const KEY = 'iori:instance-stats';
const EXPIRATION_TTL_SECONDS = 24 * 60 * 60;

const snapshotSchema = z.object({
  stats: z.object({
    userCount: z.number(),
    activeUserCountMonth: z.number(),
    activeUserCountHalfYear: z.number(),
    localPostCount: z.number(),
    domainCount: z.number(),
  }),
  computedAt: Instant.zodType,
});

export const createKvInstanceStatsSnapshotStore = (
  kv: Pick<KVNamespace, 'get' | 'put'>,
): InstanceStatsSnapshotStore => ({
  get: async (): Promise<InstanceStatsSnapshot | undefined> => {
    const parsed = snapshotSchema.safeParse(await kv.get(KEY, 'json'));
    return parsed.success ? parsed.data : undefined;
  },
  put: async (snapshot) => kv.put(KEY, JSON.stringify(snapshot), { expirationTtl: EXPIRATION_TTL_SECONDS }),
});
