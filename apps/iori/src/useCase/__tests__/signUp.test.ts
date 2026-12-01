import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { nobleArgon2idDerive } from '../../domain/password/argon2idDerive.ts';
import type { Password } from '../../domain/password/password.ts';
import type { RegistrationMode } from '../../domain/registration/registrationMode.ts';
import { RegistrationClosedError, type User } from '../../domain/user/user.ts';
import type { Username } from '../../domain/user/username.ts';
import { SignUpUseCase } from '../signUp.ts';
import {
  createMockAdminExistsResolver,
  createMockFedifyContext,
  createMockLocalAccountRegisteredStore,
  createMockRegistrationModeResolver,
  createMockUserResolverByUsername,
} from './helper/mockAdaptors.ts';

describe('SignUpUseCase', () => {
  const createDeps = (adminExists = false, mode?: RegistrationMode) => {
    const userResolverByUsername = createMockUserResolverByUsername();
    const localAccountRegisteredStore = createMockLocalAccountRegisteredStore();
    return {
      adminExistsResolver: createMockAdminExistsResolver(adminExists),
      registrationModeResolver: createMockRegistrationModeResolver(mode),
      userResolverByUsername,
      localAccountRegisteredStore,
      argon2idDerive: nobleArgon2idDerive,
    };
  };

  const input = (username: string) => ({
    username: username as Username,
    password: 'securepassword1234' as Password,
    ctx: createMockFedifyContext(),
  });

  describe('正常系', () => {
    it.each<RegistrationMode>(['admin_created', 'invite', 'open'])(
      '登録方式が %s で管理者がいなければ、登録した人を admin として作る',
      async (mode) => {
        const deps = createDeps(false, mode);
        const useCase = SignUpUseCase.create(deps);

        const result = await useCase.run(input('alice'));

        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.val.user.username).toBe('alice');
          expect(result.val.user.role).toBe('admin');
          expect(deps.localAccountRegisteredStore.store).toHaveBeenCalledTimes(1);
        }
      },
    );

    it('登録方式が open で管理者がいれば、登録した人を member として作る', async () => {
      const deps = createDeps(true, 'open');
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob'));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.val.user.username).toBe('bob');
        expect(result.val.user.role).toBe('member');
      }
      expect(deps.localAccountRegisteredStore.store).toHaveBeenCalledTimes(1);
    });

    it('3 つのイベントを 1 回の保存でまとめて渡し、パスワードはハッシュにして渡す', async () => {
      const deps = createDeps(false);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(true);
      const [registered] = vi.mocked(deps.localAccountRegisteredStore.store).mock.calls[0] ?? [];
      expect(registered?.userCreated.eventName).toBe('user.created');
      expect(registered?.userPasswordSet.eventName).toBe('userPassword.set');
      expect(registered?.localActorCreated.eventName).toBe('actor.created');
      expect(registered?.userPasswordSet.aggregateState.userId).toBe(registered?.userCreated.aggregateState.id);
      expect(registered?.userPasswordSet.aggregateState.hashedPassword.algorithm).toBe('argon2id');
      expect(JSON.stringify(registered)).not.toContain('securepassword1234');
    });
  });

  describe('異常系', () => {
    it.each<RegistrationMode>(['admin_created', 'invite'])(
      '登録方式が %s で管理者が既にいれば、RegistrationClosedError を返して何も作らない',
      async (mode) => {
        const deps = createDeps(true, mode);
        const useCase = SignUpUseCase.create(deps);

        const result = await useCase.run(input('alice'));

        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.err.type).toBe('RegistrationClosedError');
        }
        expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      },
    );

    it('登録方式を指定していなければ invite として扱い、管理者が既にいれば RegistrationClosedError を返す', async () => {
      const deps = createDeps(true);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.err.type).toBe('RegistrationClosedError');
      }
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
    });

    it('管理者の確認の後に別の登録が管理者を作っていて保存が失敗したら、RegistrationClosedError を返す', async () => {
      const deps = {
        ...createDeps(false),
        localAccountRegisteredStore: {
          store: vi.fn(() => RA.err(RegistrationClosedError.create('alice' as Username))),
        },
      };
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice'));

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.err.type).toBe('RegistrationClosedError');
      }
    });

    it.each<{ adminExists: boolean; mode: RegistrationMode }>([
      { adminExists: false, mode: 'invite' },
      { adminExists: true, mode: 'open' },
    ])(
      'ユーザー名が既に使われていれば（管理者 $adminExists、方式 $mode）、UsernameAlreadyTakenError を返して何も作らない',
      async ({ adminExists, mode }) => {
        const deps = createDeps(adminExists, mode);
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
        expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      },
    );
  });
});
