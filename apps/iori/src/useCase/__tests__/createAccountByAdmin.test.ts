import { describe, expect, it, vi } from 'vitest';

import { nobleArgon2idDerive } from '../../domain/password/argon2idDerive.ts';
import type { Password } from '../../domain/password/password.ts';
import { type User, UsernameAlreadyTakenError } from '../../domain/user/user.ts';
import type { UserId } from '../../domain/user/userId.ts';
import type { Username } from '../../domain/user/username.ts';
import { CreateAccountByAdminUseCase } from '../createAccountByAdmin.ts';
import {
  createMockFedifyContext,
  createMockLocalAccountRegisteredStore,
  createMockUserResolverByUsername,
} from './helper/mockAdaptors.ts';

describe('CreateAccountByAdminUseCase', () => {
  const adminUserId = crypto.randomUUID() as UserId;
  const memberUserId = crypto.randomUUID() as UserId;

  const createDeps = () => ({
    isInstanceAdmin: vi.fn(async (userId: UserId | undefined) => userId === adminUserId),
    userResolverByUsername: createMockUserResolverByUsername(),
    localAccountRegisteredStore: createMockLocalAccountRegisteredStore(),
    argon2idDerive: nobleArgon2idDerive,
  });

  const input = (actorUserId: UserId, username: string) => ({
    actorUserId,
    username: username as Username,
    password: 'securepassword1234' as Password,
    ctx: createMockFedifyContext(),
  });

  it('管理者が実行すると、member のアカウントを 1 回の保存で作る', async () => {
    const deps = createDeps();
    const useCase = CreateAccountByAdminUseCase.create(deps);

    const result = await useCase.run(input(adminUserId, 'alice'));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.val.user.username).toBe('alice');
      expect(result.val.user.role).toBe('member');
    }
    expect(deps.localAccountRegisteredStore.store).toHaveBeenCalledTimes(1);
    const [registered] = vi.mocked(deps.localAccountRegisteredStore.store).mock.calls[0] ?? [];
    expect(registered?.userPasswordSet.aggregateState.hashedPassword.algorithm).toBe('argon2id');
    expect(registered?.localActorCreated.aggregateState.userId).toBe(registered?.userCreated.aggregateState.id);
  });

  it('管理者でないユーザーが実行すると、NotInstanceAdminError を返して何も作らない', async () => {
    const deps = createDeps();
    const useCase = CreateAccountByAdminUseCase.create(deps);

    const result = await useCase.run(input(memberUserId, 'alice'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.err.type).toBe('NotInstanceAdminError');
    }
    expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
  });

  it('ユーザー名が既に使われていれば、UsernameAlreadyTakenError を返して何も作らない', async () => {
    const deps = createDeps();
    const existingUser: User = {
      id: crypto.randomUUID() as User['id'],
      username: 'alice' as Username,
      role: 'member',
    };
    deps.userResolverByUsername.setUser(existingUser);
    const useCase = CreateAccountByAdminUseCase.create(deps);

    const result = await useCase.run(input(adminUserId, 'alice'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.err.type).toBe('UsernameAlreadyTakenError');
    }
    expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
  });

  it.each(['agent', 'Agent', 'iori_bot', 'IOR'])(
    '予約名 %s は、ユーザー名の重複と同じ UsernameAlreadyTakenError を返して何も作らない',
    async (reserved) => {
      const deps = createDeps();
      const useCase = CreateAccountByAdminUseCase.create(deps);

      const result = await useCase.run(input(adminUserId, reserved));

      expect(result).toMatchObject({ ok: false, err: UsernameAlreadyTakenError.create(reserved as Username) });
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
    },
  );
});
