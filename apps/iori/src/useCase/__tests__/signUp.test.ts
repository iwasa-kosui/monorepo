import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { nobleArgon2idDerive } from '../../domain/password/argon2idDerive.ts';
import type { Password } from '../../domain/password/password.ts';
import { RegistrationClosedError, type User } from '../../domain/user/user.ts';
import type { Username } from '../../domain/user/username.ts';
import { SignUpUseCase } from '../signUp.ts';
import {
  createMockAdminExistsResolver,
  createMockFedifyContext,
  createMockLocalActorCreatedStore,
  createMockUserCreatedStore,
  createMockUserPasswordSetStore,
  createMockUserResolverByUsername,
} from './helper/mockAdaptors.ts';

describe('SignUpUseCase', () => {
  const createDeps = (adminExists = false) => {
    const userResolverByUsername = createMockUserResolverByUsername();
    const userCreatedStore = createMockUserCreatedStore();
    const localActorCreatedStore = createMockLocalActorCreatedStore();
    const userPasswordSetStore = createMockUserPasswordSetStore();
    return {
      adminExistsResolver: createMockAdminExistsResolver(adminExists),
      userResolverByUsername,
      userCreatedStore,
      localActorCreatedStore,
      userPasswordSetStore,
      argon2idDerive: nobleArgon2idDerive,
    };
  };

  const input = (username: string) => ({
    username: username as Username,
    password: 'securepassword1234' as Password,
    ctx: createMockFedifyContext(),
  });

  describe('正常系', () => {
    it('管理者がいなければ、登録した人を admin として作る', async () => {
      const deps = createDeps(false);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.val.user.username).toBe('alice');
        expect(result.val.user.role).toBe('admin');
        expect(deps.userCreatedStore.store).toHaveBeenCalledTimes(1);
        expect(deps.localActorCreatedStore.store).toHaveBeenCalledTimes(1);
        expect(deps.userPasswordSetStore.store).toHaveBeenCalledTimes(1);
      }
    });
  });

  describe('異常系', () => {
    it('管理者が既にいれば、RegistrationClosedError を返して何も作らない', async () => {
      const deps = createDeps(true);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.err.type).toBe('RegistrationClosedError');
      }
      expect(deps.userCreatedStore.store).not.toHaveBeenCalled();
      expect(deps.localActorCreatedStore.store).not.toHaveBeenCalled();
      expect(deps.userPasswordSetStore.store).not.toHaveBeenCalled();
    });

    it('管理者の確認の後に別の登録が管理者を作っていて保存が失敗したら、RegistrationClosedError を返して以降を作らない', async () => {
      const deps = {
        ...createDeps(false),
        userCreatedStore: { store: vi.fn(() => RA.err(RegistrationClosedError.create('alice' as Username))) },
      };
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.err.type).toBe('RegistrationClosedError');
      }
      expect(deps.localActorCreatedStore.store).not.toHaveBeenCalled();
      expect(deps.userPasswordSetStore.store).not.toHaveBeenCalled();
    });

    it('ユーザー名が既に使われていれば、UsernameAlreadyTakenError を返して何も作らない', async () => {
      const deps = createDeps(false);
      const existingUser: User = {
        id: crypto.randomUUID() as User['id'],
        username: 'alice' as Username,
        role: 'member',
      };
      deps.userResolverByUsername.setUser(existingUser);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.err.type).toBe('UsernameAlreadyTakenError');
      }
      expect(deps.userCreatedStore.store).not.toHaveBeenCalled();
      expect(deps.localActorCreatedStore.store).not.toHaveBeenCalled();
      expect(deps.userPasswordSetStore.store).not.toHaveBeenCalled();
    });
  });
});
