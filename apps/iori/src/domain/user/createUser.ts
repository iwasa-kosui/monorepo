import type { RA } from '@iwasa-kosui/result';

import type { Instant } from '../instant/instant.ts';
import type { RegistrationClosedError, User } from './user.ts';
import { UserEvent } from './userAggregate.ts';
import { UserId } from './userId.ts';

type Payload = Omit<User, 'id'>;

export type UserCreated = UserEvent<User, 'user.created', Payload>;

export const createUser = (now: Instant) => (payload: Payload): UserCreated => {
  const user = {
    id: UserId.generate(),
    ...payload,
  };
  return UserEvent.create(user.id, user, 'user.created', payload, now);
};

export type UserCreatedStore = Readonly<{
  store: (...events: readonly UserCreated[]) => RA<void, RegistrationClosedError>;
}>;
