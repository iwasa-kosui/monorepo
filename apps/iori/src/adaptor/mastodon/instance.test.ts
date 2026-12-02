import { describe, expect, it } from 'vitest';

import { type Account, InstanceV1Schema, InstanceV2Schema } from './entities.ts';
import { buildInstanceV1, buildInstanceV2 } from './instance.ts';

const contactAccount: Account = {
  id: 'actor-id',
  username: 'kosui',
  acct: 'kosui',
  url: 'https://iori.example/users/kosui',
  uri: 'https://iori.example/users/kosui',
  display_name: 'kosui',
  note: '',
  avatar: 'https://iori.example/static/avatar.png',
  avatar_static: 'https://iori.example/static/avatar.png',
  header: 'https://iori.example/static/header.png',
  header_static: 'https://iori.example/static/header.png',
  locked: false,
  fields: [],
  emojis: [],
  bot: false,
  group: false,
  discoverable: null,
  indexable: false,
  hide_collections: null,
  created_at: '2025-01-01T00:00:00.000Z',
  last_status_at: null,
  statuses_count: 0,
  followers_count: 0,
  following_count: 0,
};

const props = {
  domain: 'iori.example',
  title: 'iori',
  description: 'A single user server',
  languages: ['ja'],
  ioriVersion: '1.2.3',
  contactAccount,
  vapidPublicKey: 'BKey',
  registrationMode: 'invite' as const,
  stats: {
    userCount: 3,
    activeUserCountMonth: 2,
    activeUserCountHalfYear: 3,
    localPostCount: 41,
    domainCount: 17,
  },
};

describe('buildInstanceV2', () => {
  it('builds an InstanceV2 that passes the schema', () => {
    const instance = buildInstanceV2(props);

    expect(InstanceV2Schema.safeParse(instance).success).toBe(true);
    expect(instance.version).toBe('4.3.0 (compatible; iori 1.2.3)');
    expect(instance.configuration.urls).not.toHaveProperty('streaming');
  });

  it('usage.users.active_month に直近30日の利用者数を入れる', () => {
    expect(buildInstanceV2(props).usage).toEqual({ users: { active_month: 2 } });
  });

  it('omits configuration.vapid when there is no key', () => {
    const instance = buildInstanceV2({ ...props, vapidPublicKey: null });

    expect(InstanceV2Schema.safeParse(instance).success).toBe(true);
    expect(instance.configuration).not.toHaveProperty('vapid');
  });

  it.each([
    { registrationMode: 'open' as const, enabled: true },
    { registrationMode: 'invite' as const, enabled: false },
    { registrationMode: 'admin_created' as const, enabled: false },
  ])(
    '登録方式が $registrationMode のとき、registrations.enabled を $enabled にする',
    ({ registrationMode, enabled }) => {
      const instance = buildInstanceV2({ ...props, registrationMode });

      expect(InstanceV2Schema.safeParse(instance).success).toBe(true);
      expect(instance.registrations).toEqual({ enabled, approval_required: false, message: null, url: null });
    },
  );
});

describe('languages', () => {
  it('v1 と v2 の languages に、渡された言語だけを入れる', () => {
    expect(buildInstanceV1(props).languages).toEqual(['ja']);
    expect(buildInstanceV2(props).languages).toEqual(['ja']);
  });
});

describe('buildInstanceV1', () => {
  it('builds an InstanceV1 that passes the schema', () => {
    const instance = buildInstanceV1(props);

    expect(InstanceV1Schema.safeParse(instance).success).toBe(true);
    expect(instance.version).toBe('4.3.0 (compatible; iori 1.2.3)');
  });

  it('stats に利用者数、ローカル投稿数、連合先のドメイン数を入れる', () => {
    expect(buildInstanceV1(props).stats).toEqual({ user_count: 3, status_count: 41, domain_count: 17 });
  });

  it('omits configuration.vapid when there is no key', () => {
    const instance = buildInstanceV1({ ...props, vapidPublicKey: null });

    expect(instance.configuration).not.toHaveProperty('vapid');
  });

  it.each([
    { registrationMode: 'open' as const, registrations: true, invitesEnabled: false },
    { registrationMode: 'invite' as const, registrations: false, invitesEnabled: true },
    { registrationMode: 'admin_created' as const, registrations: false, invitesEnabled: false },
  ])(
    '登録方式が $registrationMode のとき、registrations を $registrations、invites_enabled を $invitesEnabled にし、承認は常に false にする',
    ({ registrationMode, registrations, invitesEnabled }) => {
      const instance = buildInstanceV1({ ...props, registrationMode });

      expect(InstanceV1Schema.safeParse(instance).success).toBe(true);
      expect(instance).toMatchObject({ registrations, approval_required: false, invites_enabled: invitesEnabled });
    },
  );
});
