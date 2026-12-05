import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { Instant } from '../../domain/instant/instant.ts';
import { nobleArgon2idDerive } from '../../domain/password/argon2idDerive.ts';
import type { Password } from '../../domain/password/password.ts';
import { InviteId } from '../../domain/registration/inviteId.ts';
import { InviteToken } from '../../domain/registration/inviteToken.ts';
import { OwnerInviteCode } from '../../domain/registration/ownerInviteCode.ts';
import { InvalidInviteError, RegistrationInvite } from '../../domain/registration/registrationInvite.ts';
import type { RegistrationMode } from '../../domain/registration/registrationMode.ts';
import { RegistrationClosedError, type User, UsernameAlreadyTakenError } from '../../domain/user/user.ts';
import { UserId } from '../../domain/user/userId.ts';
import type { Username } from '../../domain/user/username.ts';
import { SignUpUseCase } from '../signUp.ts';
import {
  createMockAdminExistsResolver,
  createMockFedifyContext,
  createMockInvitedLocalAccountRegisteredStore,
  createMockLocalAccountRegisteredStore,
  createMockRegistrationInviteResolverByTokenHash,
  createMockRegistrationModeResolver,
  createMockUserResolverByUsername,
} from './helper/mockAdaptors.ts';

describe('SignUpUseCase', () => {
  const OWNER_CODE = 'owner-invite-code-for-test';

  const createDeps = (
    adminExists = false,
    mode?: RegistrationMode,
    invite?: RegistrationInvite,
    ownerCode: string | null = OWNER_CODE,
  ) => {
    const userResolverByUsername = createMockUserResolverByUsername();
    const localAccountRegisteredStore = createMockLocalAccountRegisteredStore();
    return {
      adminExistsResolver: createMockAdminExistsResolver(adminExists),
      ownerInviteCodeHashResolver: {
        resolve: vi.fn(async () => RA.ok(await OwnerInviteCode.hashConfigured(ownerCode ?? undefined))),
      },
      registrationModeResolver: createMockRegistrationModeResolver(mode),
      userResolverByUsername,
      registrationInviteResolverByTokenHash: createMockRegistrationInviteResolverByTokenHash(invite),
      localAccountRegisteredStore,
      invitedLocalAccountRegisteredStore: createMockInvitedLocalAccountRegisteredStore(),
      argon2idDerive: nobleArgon2idDerive,
    };
  };

  const input = (username: string, inviteToken?: string) => ({
    username: username as Username,
    password: 'securepassword1234' as Password,
    inviteToken,
    ctx: createMockFedifyContext(),
  });

  const DAY = 24 * 60 * 60 * 1000;
  const createInvite = (overrides: Partial<RegistrationInvite> = {}): RegistrationInvite =>
    RegistrationInvite.orThrow({
      id: InviteId.generate(),
      createdBy: UserId.generate(),
      createdAt: Instant.now(),
      expiresAt: Instant.addDuration(Instant.now(), DAY),
      revokedAt: null,
      redemption: null,
      ...overrides,
    });

  describe('正常系', () => {
    it.each<RegistrationMode>(['admin_created', 'invite', 'open'])(
      '登録方式が %s で管理者がいなければ、登録した人を admin として作る',
      async (mode) => {
        const deps = createDeps(false, mode);
        const useCase = SignUpUseCase.create(deps);

        const result = await useCase.run(input('alice', OWNER_CODE));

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

      const result = await useCase.run(input('alice', OWNER_CODE));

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

      const result = await useCase.run(input('alice', OWNER_CODE));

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

        const result = await useCase.run(input('alice', OWNER_CODE));

        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.err.type).toBe('UsernameAlreadyTakenError');
        }
        expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      },
    );
  });

  describe('招待', () => {
    const token = InviteToken.generate();

    it('招待制で有効な招待リンクがあれば、member として作り、招待の使用と同じ保存で渡す', async () => {
      const invite = createInvite();
      const deps = createDeps(true, 'invite', invite);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', token));

      expect(result.ok).toBe(true);
      if (result.ok) expect(result.val.user).toMatchObject({ username: 'bob', role: 'member' });
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      const [stored] = vi.mocked(deps.invitedLocalAccountRegisteredStore.store).mock.calls[0] ?? [];
      expect(stored?.redeemed.eventName).toBe('registrationInvite.redeemed');
      expect(stored?.redeemed.eventPayload).toMatchObject({
        id: invite.id,
        userId: stored?.registered.userCreated.aggregateState.id,
      });
    });

    it('招待はトークンそのものではなく、SHA-256 のハッシュで引く', async () => {
      const deps = createDeps(true, 'invite', createInvite());
      const useCase = SignUpUseCase.create(deps);

      await useCase.run(input('bob', token));

      expect(deps.registrationInviteResolverByTokenHash.resolve).toHaveBeenCalledWith(await InviteToken.hash(token));
    });

    it('管理者がいなければ、所有者のコードで admin として作り、招待を引かない', async () => {
      const deps = createDeps(false, 'invite', createInvite());
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice', OWNER_CODE));

      expect(result.ok).toBe(true);
      if (result.ok) expect(result.val.user.role).toBe('admin');
      expect(deps.localAccountRegisteredStore.store).toHaveBeenCalledTimes(1);
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
      expect(deps.registrationInviteResolverByTokenHash.resolve).not.toHaveBeenCalled();
    });

    it('誰でも登録できる方式なら、招待を無視して member として作り、招待を消費しない', async () => {
      const deps = createDeps(true, 'open', createInvite());
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', token));

      expect(result.ok).toBe(true);
      if (result.ok) expect(result.val.user.role).toBe('member');
      expect(deps.localAccountRegisteredStore.store).toHaveBeenCalledTimes(1);
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
      expect(deps.registrationInviteResolverByTokenHash.resolve).not.toHaveBeenCalled();
    });

    it.each<{ mode: RegistrationMode; empty: string | undefined }>([
      { mode: 'invite', empty: undefined },
      { mode: 'invite', empty: '' },
      { mode: 'admin_created', empty: undefined },
      { mode: 'admin_created', empty: '' },
    ])(
      '登録方式が $mode で招待リンクが $empty なら、RegistrationClosedError を返して何も作らない',
      async ({ mode, empty }) => {
        const deps = createDeps(true, mode, createInvite());
        const useCase = SignUpUseCase.create(deps);

        const result = await useCase.run(input('bob', empty));

        expect(result).toMatchObject({ ok: false, err: { type: 'RegistrationClosedError' } });
        expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
        expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
      },
    );

    it('管理者がアカウントを作る方式なら、有効な招待リンクがあっても RegistrationClosedError を返す', async () => {
      const deps = createDeps(true, 'admin_created', createInvite());
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', token));

      expect(result).toMatchObject({ ok: false, err: { type: 'RegistrationClosedError' } });
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
    });

    it.each([
      { name: '存在しない', invite: undefined },
      { name: '期限切れの', invite: () => createInvite({ expiresAt: Instant.orThrow(Date.now() - 1) }) },
      { name: '取り消し済みの', invite: () => createInvite({ revokedAt: Instant.orThrow(Date.now() - 1) }) },
      {
        name: '使用済みの',
        invite: () =>
          createInvite({ redemption: { userId: UserId.generate(), redeemedAt: Instant.orThrow(Date.now() - 1) } }),
      },
    ])('$name招待リンクなら、InvalidInviteError を返して何も作らない', async ({ invite }) => {
      const deps = createDeps(true, 'invite', invite?.());
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', token));

      expect(result).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
    });

    it('検証の後に別の登録が同じ招待を使い、保存が失敗したら、InvalidInviteError を返す', async () => {
      const deps = createDeps(true, 'invite', createInvite());
      deps.invitedLocalAccountRegisteredStore.store.mockReturnValueOnce(RA.err(InvalidInviteError.create()));
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', token));

      expect(result).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
    });

    it('ユーザー名が既に使われていれば、UsernameAlreadyTakenError を返し、招待を使わない', async () => {
      const deps = createDeps(true, 'invite', createInvite());
      deps.userResolverByUsername.setUser({
        id: crypto.randomUUID() as User['id'],
        username: 'bob' as Username,
        role: 'member',
      });
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', token));

      expect(result).toMatchObject({ ok: false, err: { type: 'UsernameAlreadyTakenError' } });
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
    });
  });

  describe('所有者の招待コード', () => {
    it.each([
      { name: '違う', code: 'another-code' },
      { name: '正しいコードの一部だけの', code: OWNER_CODE.slice(0, -1) },
      { name: '空の', code: '' },
      { name: '無い', code: undefined },
    ])('管理者がおらず、コードが$nameとき、InvalidInviteError を返して何も作らない', async ({ code }) => {
      const deps = createDeps(false);
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('alice', code));

      expect(result).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
    });

    it.each([
      { name: '未設定', ownerCode: null },
      { name: '空文字', ownerCode: '' },
      { name: '空白だけ', ownerCode: '   ' },
    ])(
      '管理者がおらず、コードが$nameなら、入力が何であっても RegistrationClosedError を返して何も作らない',
      async ({ ownerCode }) => {
        const deps = createDeps(false, 'invite', undefined, ownerCode);
        const useCase = SignUpUseCase.create(deps);

        for (const code of [undefined, '', '   ', ownerCode ?? 'anything']) {
          const result = await useCase.run(input('alice', code));

          expect(result).toMatchObject({ ok: false, err: { type: 'RegistrationClosedError' } });
        }
        expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
        expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
      },
    );

    it('管理者がいれば、所有者のコードでは登録できず、DB の招待として引いて InvalidInviteError を返す', async () => {
      const deps = createDeps(true, 'invite');
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('bob', OWNER_CODE));

      expect(result).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
      expect(deps.registrationInviteResolverByTokenHash.resolve).toHaveBeenCalledWith(
        await InviteToken.hash(OWNER_CODE),
      );
      expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
      expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
    });

    it.each([
      { name: 'コードが違う', ownerCode: OWNER_CODE, code: 'another-code', type: 'InvalidInviteError' },
      { name: 'コードが未設定', ownerCode: null, code: OWNER_CODE, type: 'RegistrationClosedError' },
    ])(
      'ユーザー名が既に使われていても、$name なら UsernameAlreadyTakenError ではなく $type を返す',
      async ({ ownerCode, code, type }) => {
        const deps = createDeps(false, 'invite', undefined, ownerCode);
        deps.userResolverByUsername.setUser({
          id: crypto.randomUUID() as User['id'],
          username: 'alice' as Username,
          role: 'member',
        });
        const useCase = SignUpUseCase.create(deps);

        const result = await useCase.run(input('alice', code));

        expect(result).toMatchObject({ ok: false, err: { type } });
      },
    );
  });

  describe('予約名', () => {
    it.each(['agent', 'Agent', 'AGENT', 'iori_bot', 'Iori', 'IOR'])(
      'ユーザー名 %s は、ユーザー名の重複と同じ UsernameAlreadyTakenError を返して何も作らない',
      async (reserved) => {
        for (
          const deps of [
            createDeps(false, 'invite', undefined, OWNER_CODE),
            createDeps(true, 'open'),
          ]
        ) {
          const useCase = SignUpUseCase.create(deps);

          const result = await useCase.run(input(reserved, OWNER_CODE));

          expect(result).toMatchObject({ ok: false, err: UsernameAlreadyTakenError.create(reserved as Username) });
          expect(deps.localAccountRegisteredStore.store).not.toHaveBeenCalled();
          expect(deps.invitedLocalAccountRegisteredStore.store).not.toHaveBeenCalled();
        }
      },
    );

    it('招待が無効なら、予約名でも InvalidInviteError を返し、予約名であることを漏らさない', async () => {
      const deps = createDeps(true, 'invite');
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('agent', 'invalid-token'));

      expect(result).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
    });

    it('予約名の一部を含むだけのユーザー名は登録できる', async () => {
      const deps = createDeps(true, 'open');
      const useCase = SignUpUseCase.create(deps);

      const result = await useCase.run(input('agent007'));

      expect(result.ok).toBe(true);
    });
  });
});
