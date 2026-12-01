import type { NodeInfo } from '@fedify/fedify';

import type { InstanceStats } from '../../domain/instance/instanceStats.ts';

export const buildNodeInfo = (ioriVersion: string, stats: InstanceStats): NodeInfo => ({
  software: {
    name: 'iori',
    version: ioriVersion,
  },
  protocols: ['activitypub'],
  openRegistrations: false,
  usage: {
    users: {
      total: stats.userCount,
      activeMonth: stats.activeUserCountMonth,
      activeHalfyear: stats.activeUserCountHalfYear,
    },
    localPosts: stats.localPostCount,
    localComments: 0,
  },
});
