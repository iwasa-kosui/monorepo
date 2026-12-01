import type { NodeInfo } from '@fedify/fedify';

import type { InstanceStats } from '../../domain/instance/instanceStats.ts';
import type { RegistrationMode } from '../../domain/registration/registrationMode.ts';

export const buildNodeInfo = (
  ioriVersion: string,
  stats: InstanceStats,
  registrationMode: RegistrationMode,
): NodeInfo => ({
  software: {
    name: 'iori',
    version: ioriVersion,
  },
  protocols: ['activitypub'],
  openRegistrations: registrationMode === 'open',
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
