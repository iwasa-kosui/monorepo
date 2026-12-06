import type { Context } from '@fedify/fedify';
import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { Argon2idDerive } from '../domain/password/argon2idDerive.ts';
import { Password } from '../domain/password/password.ts';
import { InviteToken } from '../domain/registration/inviteToken.ts';
import { OwnerInviteCode, type OwnerInviteCodeHashResolver } from '../domain/registration/ownerInviteCode.ts';
import {
  InvalidInviteError,
  type InvitedLocalAccountRegisteredStore,
  RegistrationInvite,
  type RegistrationInviteResolverByTokenHash,
} from '../domain/registration/registrationInvite.ts';
import type { RegistrationModeResolver } from '../domain/registration/registrationPolicy.ts';
import {
  type LocalAccountRegistered,
  type LocalAccountRegisteredStore,
  registerLocalAccount,
} from '../domain/user/registerLocalAccount.ts';
import { ReservedUsername } from '../domain/user/reservedUsername.ts';
import {
  type AdminExistsResolver,
  RegistrationClosedError,
  User,
  UsernameAlreadyTakenError,
  type UserResolverByUsername,
} from '../domain/user/user.ts';
import type { Username } from '../domain/user/username.ts';
import type { UserRole } from '../domain/user/userRole.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{
  username: Username;
  password: Password;
  inviteToken?: string | undefined;
  ctx: Context<unknown>;
}>;

type Ok = Readonly<{
  user: User;
}>;

type SignUpUseCase = UseCase<
  Input,
  Ok,
  UsernameAlreadyTakenError | RegistrationClosedError | InvalidInviteError
>;

export type SignUpDeps = Readonly<{
  adminExistsResolver: AdminExistsResolver;
  ownerInviteCodeHashResolver: OwnerInviteCodeHashResolver;
  registrationModeResolver: RegistrationModeResolver;
  userResolverByUsername: UserResolverByUsername;
  registrationInviteResolverByTokenHash: RegistrationInviteResolverByTokenHash;
  localAccountRegisteredStore: LocalAccountRegisteredStore;
  invitedLocalAccountRegisteredStore: InvitedLocalAccountRegisteredStore;
  argon2idDerive: Argon2idDerive;
}>;

const create = ({
  adminExistsResolver,
  ownerInviteCodeHashResolver,
  registrationModeResolver,
  userResolverByUsername,
  registrationInviteResolverByTokenHash,
  localAccountRegisteredStore,
  invitedLocalAccountRegisteredStore,
  argon2idDerive,
}: SignUpDeps): SignUpUseCase => {
  const errIfUsernameTaken = (
    existingUser: User | undefined,
  ): RA<void, UsernameAlreadyTakenError> => {
    if (existingUser) {
      return RA.err(UsernameAlreadyTakenError.create(existingUser.username));
    }
    return RA.ok(undefined);
  };
  const errIfUsernameReserved = (username: Username): RA<void, UsernameAlreadyTakenError> =>
    ReservedUsername.isReserved(username)
      ? RA.err(UsernameAlreadyTakenError.create(username))
      : RA.ok(undefined);
  const resolveOwnerRegistration = async (
    username: Username,
    inviteToken: string | undefined,
  ): RA<
    Readonly<{ role: UserRole; invite: RegistrationInvite | undefined }>,
    RegistrationClosedError | InvalidInviteError
  > => {
    const expected = (await ownerInviteCodeHashResolver.resolve()).val;
    if (expected === undefined) {
      return RA.err(RegistrationClosedError.create(username));
    }
    if (inviteToken === undefined || inviteToken === '' || !await OwnerInviteCode.matches(expected, inviteToken)) {
      return RA.err(InvalidInviteError.create());
    }
    return RA.ok({ role: 'admin', invite: undefined });
  };
  const resolveInvite = async (
    inviteToken: string,
    now: Instant,
  ): RA<RegistrationInvite, InvalidInviteError> => {
    const invite = (await registrationInviteResolverByTokenHash.resolve(await InviteToken.hash(inviteToken))).val;
    if (invite === undefined || RegistrationInvite.statusOf(invite, now) !== 'active') {
      return RA.err(InvalidInviteError.create());
    }
    return RA.ok(invite);
  };
  const resolveRegistration = async (
    username: Username,
    adminExists: boolean,
    inviteToken: string | undefined,
    now: Instant,
  ): RA<
    Readonly<{ role: UserRole; invite: RegistrationInvite | undefined }>,
    RegistrationClosedError | InvalidInviteError
  > => {
    if (!adminExists) {
      return resolveOwnerRegistration(username, inviteToken);
    }
    const mode = await registrationModeResolver.resolve();
    if (mode.ok && mode.val === 'open') {
      return RA.ok({ role: 'member', invite: undefined });
    }
    if (mode.ok && mode.val === 'invite' && inviteToken !== undefined && inviteToken !== '') {
      return RA.flow(
        resolveInvite(inviteToken, now),
        RA.map((invite) => ({ role: 'member' as const, invite })),
      );
    }
    return RA.err(RegistrationClosedError.create(username));
  };
  const storeRegistered = (
    now: Instant,
    registered: LocalAccountRegistered,
    invite: RegistrationInvite | undefined,
  ): RA<void, RegistrationClosedError | UsernameAlreadyTakenError | InvalidInviteError> => {
    if (invite === undefined) {
      return localAccountRegisteredStore.store(registered);
    }
    const redeemed = RegistrationInvite.redeem(now)(invite, registered.userCreated.aggregateState.id);
    if (!redeemed.ok) {
      return RA.err(redeemed.err);
    }
    return invitedLocalAccountRegisteredStore.store({ registered, redeemed: redeemed.val });
  };

  const run = async (input: Input) => {
    const now = Instant.now();
    return RA.flow(
      RA.ok(input),
      RA.andBind('adminExists', () => adminExistsResolver.resolve()),
      RA.andBind(
        'registration',
        ({ username, adminExists, inviteToken }) => resolveRegistration(username, adminExists, inviteToken, now),
      ),
      RA.andThrough(({ username }) => errIfUsernameReserved(username)),
      RA.andBind('existingUser', ({ username }) => userResolverByUsername.resolve(username)),
      RA.andThrough(({ existingUser }) => errIfUsernameTaken(existingUser)),
      RA.bind('hashedPassword', ({ password }) => Password.hashPassword(argon2idDerive)(password)),
      RA.bind(
        'registered',
        ({ username, registration, hashedPassword, ctx }) =>
          registerLocalAccount(now)({ username, role: registration.role, hashedPassword, ctx }),
      ),
      RA.andThrough(({ registered, registration }) => storeRegistered(now, registered, registration.invite)),
      RA.map(({ registered }) => ({ user: registered.userCreated.aggregateState })),
    );
  };

  return { run };
};

export const createSignUpUseCase = (deps: SignUpDeps): SignUpUseCase => create(deps);

export const SignUpUseCase = {
  create,
} as const;
