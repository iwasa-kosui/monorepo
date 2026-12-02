import type { Context } from '@fedify/fedify';
import type { RA } from '@iwasa-kosui/result';

import { createLocalActor, type LocalActorCreated } from '../actor/createLocalActor.ts';
import type { Instant } from '../instant/instant.ts';
import type { HashedPassword } from '../password/password.ts';
import { UserPassword, type UserPasswordSet } from '../password/userPassword.ts';
import { createUser, type UserCreated } from './createUser.ts';
import type { RegistrationClosedError, UsernameAlreadyTakenError } from './user.ts';
import type { Username } from './username.ts';
import type { UserRole } from './userRole.ts';

type Payload = Readonly<{
  username: Username;
  role: UserRole;
  hashedPassword: HashedPassword;
  ctx: Context<unknown>;
}>;

export type LocalAccountRegistered = Readonly<{
  userCreated: UserCreated;
  userPasswordSet: UserPasswordSet;
  localActorCreated: LocalActorCreated;
}>;

export const registerLocalAccount = (now: Instant) => (payload: Payload): LocalAccountRegistered => {
  const userCreated = createUser(now)({ username: payload.username, role: payload.role });
  const user = userCreated.aggregateState;
  return {
    userCreated,
    userPasswordSet: UserPassword.setUserPassword(now)({ userId: user.id, hashedPassword: payload.hashedPassword }),
    localActorCreated: createLocalActor(user, payload.ctx, now),
  };
};

export type LocalAccountRegisteredStore = Readonly<{
  store: (registered: LocalAccountRegistered) => RA<void, RegistrationClosedError | UsernameAlreadyTakenError>;
}>;
