import type { Context } from '@fedify/fedify';
import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { Argon2idDerive } from '../domain/password/argon2idDerive.ts';
import { Password } from '../domain/password/password.ts';
import type { RegistrationModeResolver } from '../domain/registration/registrationPolicy.ts';
import { type LocalAccountRegisteredStore, registerLocalAccount } from '../domain/user/registerLocalAccount.ts';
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
  ctx: Context<unknown>;
}>;

type Ok = Readonly<{
  user: User;
}>;

type SignUpUseCase = UseCase<
  Input,
  Ok,
  UsernameAlreadyTakenError | RegistrationClosedError
>;

export type SignUpDeps = Readonly<{
  adminExistsResolver: AdminExistsResolver;
  registrationModeResolver: RegistrationModeResolver;
  userResolverByUsername: UserResolverByUsername;
  localAccountRegisteredStore: LocalAccountRegisteredStore;
  argon2idDerive: Argon2idDerive;
}>;

const create = ({
  adminExistsResolver,
  registrationModeResolver,
  userResolverByUsername,
  localAccountRegisteredStore,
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
  const resolveRole = async (
    username: Username,
    adminExists: boolean,
  ): RA<UserRole, RegistrationClosedError> => {
    if (!adminExists) {
      return RA.ok('admin');
    }
    const mode = await registrationModeResolver.resolve();
    if (mode.ok && mode.val === 'open') {
      return RA.ok('member');
    }
    return RA.err(RegistrationClosedError.create(username));
  };

  const run = async (input: Input) => {
    const now = Instant.now();
    return RA.flow(
      RA.ok(input),
      RA.andBind('adminExists', () => adminExistsResolver.resolve()),
      RA.andBind('role', ({ username, adminExists }) => resolveRole(username, adminExists)),
      RA.andBind('existingUser', ({ username }) => userResolverByUsername.resolve(username)),
      RA.andThrough(({ existingUser }) => errIfUsernameTaken(existingUser)),
      RA.bind('hashedPassword', ({ password }) => Password.hashPassword(argon2idDerive)(password)),
      RA.bind(
        'registered',
        ({ username, role, hashedPassword, ctx }) => registerLocalAccount(now)({ username, role, hashedPassword, ctx }),
      ),
      RA.andThrough(({ registered }) => localAccountRegisteredStore.store(registered)),
      RA.map(({ registered }) => ({ user: registered.userCreated.aggregateState })),
    );
  };

  return { run };
};

export const createSignUpUseCase = (deps: SignUpDeps): SignUpUseCase => create(deps);

export const SignUpUseCase = {
  create,
} as const;
