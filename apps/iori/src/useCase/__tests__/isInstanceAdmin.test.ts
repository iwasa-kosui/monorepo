import { RA } from '@iwasa-kosui/result';
import { describe, expect, it } from 'vitest';

import type { User, UserResolver } from '../../domain/user/user.ts';
import { UserId } from '../../domain/user/userId.ts';
import { Username } from '../../domain/user/username.ts';
import { IsInstanceAdmin } from '../isInstanceAdmin.ts';

const userOf = (role: User['role']): User => ({
  id: UserId.generate(),
  username: Username.parseOrThrow('someone'),
  role,
});

const create = (found: User | undefined) => ({
  isInstanceAdmin: IsInstanceAdmin.create({
    userResolver: { resolve: async () => RA.ok(found) } as UserResolver,
  }),
});

describe('IsInstanceAdmin', () => {
  it('role が admin のユーザーだけを管理者として認める', async () => {
    const admin = userOf('admin');
    const member = userOf('member');

    expect(await create(admin).isInstanceAdmin(admin.id)).toBe(true);
    expect(await create(member).isInstanceAdmin(member.id)).toBe(false);
  });

  it('ユーザー ID が無いときは認めない', async () => {
    const { isInstanceAdmin } = create(userOf('admin'));

    expect(await isInstanceAdmin(undefined)).toBe(false);
  });

  it('ユーザーが見つからないときは認めない', async () => {
    const { isInstanceAdmin } = create(undefined);

    expect(await isInstanceAdmin(UserId.generate())).toBe(false);
  });
});
