import type { Context } from '@fedify/fedify';
import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { Argon2idDerive } from '../domain/password/argon2idDerive.ts';
import { Password } from '../domain/password/password.ts';
import { type LocalAccountRegisteredStore, registerLocalAccount } from '../domain/user/registerLocalAccount.ts';
import { ReservedUsername } from '../domain/user/reservedUsername.ts';
import {
  NotInstanceAdminError,
  type RegistrationClosedError,
  type User,
  UsernameAlreadyTakenError,
  type UserResolverByUsername,
} from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { Username } from '../domain/user/username.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{
  actorUserId: UserId;
  username: Username;
  password: Password;
  ctx: Context<unknown>;
}>;

type Ok = Readonly<{
  user: User;
}>;

export type CreateAccountByAdminUseCase = UseCase<
  Input,
  Ok,
  NotInstanceAdminError | UsernameAlreadyTakenError | RegistrationClosedError
>;

export type CreateAccountByAdminDeps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  userResolverByUsername: UserResolverByUsername;
  localAccountRegisteredStore: LocalAccountRegisteredStore;
  argon2idDerive: Argon2idDerive;
}>;

const create = ({
  isInstanceAdmin,
  userResolverByUsername,
  localAccountRegisteredStore,
  argon2idDerive,
}: CreateAccountByAdminDeps): CreateAccountByAdminUseCase => {
  const errIfNotAdmin = async (actorUserId: UserId): RA<void, NotInstanceAdminError> =>
    await isInstanceAdmin(actorUserId)
      ? RA.ok(undefined)
      : RA.err(NotInstanceAdminError.create(actorUserId));
  const errIfUsernameTaken = (
    existingUser: User | undefined,
  ): RA<void, UsernameAlreadyTakenError> =>
    existingUser
      ? RA.err(UsernameAlreadyTakenError.create(existingUser.username))
      : RA.ok(undefined);
  const errIfUsernameReserved = (username: Username): RA<void, UsernameAlreadyTakenError> =>
    ReservedUsername.isReserved(username)
      ? RA.err(UsernameAlreadyTakenError.create(username))
      : RA.ok(undefined);

  const run = async (input: Input) => {
    const now = Instant.now();
    return RA.flow(
      RA.ok(input),
      RA.andThrough(({ actorUserId }) => errIfNotAdmin(actorUserId)),
      RA.andThrough(({ username }) => errIfUsernameReserved(username)),
      RA.andBind('existingUser', ({ username }) => userResolverByUsername.resolve(username)),
      RA.andThrough(({ existingUser }) => errIfUsernameTaken(existingUser)),
      RA.bind('hashedPassword', ({ password }) => Password.hashPassword(argon2idDerive)(password)),
      RA.bind(
        'registered',
        ({ username, hashedPassword, ctx }) =>
          registerLocalAccount(now)({ username, role: 'member', hashedPassword, ctx }),
      ),
      RA.andThrough(({ registered }) => localAccountRegisteredStore.store(registered)),
      RA.map(({ registered }) => ({ user: registered.userCreated.aggregateState })),
    );
  };

  return { run };
};

export const CreateAccountByAdminUseCase = { create } as const;
