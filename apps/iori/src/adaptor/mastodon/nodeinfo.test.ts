import { describe, expect, it } from 'vitest';

import { buildNodeInfo } from './nodeinfo.ts';

const stats = {
  userCount: 4,
  activeUserCountMonth: 2,
  activeUserCountHalfYear: 3,
  localPostCount: 41,
  domainCount: 17,
};

describe('buildNodeInfo', () => {
  it('usage に利用者数、直近30日と180日の利用者数、ローカル投稿数を入れる', () => {
    const nodeInfo = buildNodeInfo('1.2.3', stats, 'invite');

    expect(nodeInfo.usage).toEqual({
      users: { total: 4, activeMonth: 2, activeHalfyear: 3 },
      localPosts: 41,
      localComments: 0,
    });
  });

  it.each([
    { registrationMode: 'open' as const, openRegistrations: true },
    { registrationMode: 'invite' as const, openRegistrations: false },
    { registrationMode: 'admin_created' as const, openRegistrations: false },
  ])(
    '登録方式が $registrationMode のとき、openRegistrations を $openRegistrations にする',
    ({ registrationMode, openRegistrations }) => {
      expect(buildNodeInfo('1.2.3', stats, registrationMode).openRegistrations).toBe(openRegistrations);
    },
  );
});
