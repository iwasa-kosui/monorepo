import z from 'zod/v4';

import { type InferSchema, Schema } from '../../helper/schema.ts';
import type { LocalActor } from '../actor/localActor.ts';
import { Agg } from '../aggregate/index.ts';
import { createUser } from './createUser.ts';
import { UserId } from './userId.ts';
import { Username } from './username.ts';
import { UserRole } from './userRole.ts';

const schema = Schema.create(z.object({
  id: UserId.zodType,
  username: Username.zodType,
  role: UserRole.zodType,
}));

export type User = InferSchema<typeof schema>;

export const User = {
  ...schema,
  createUser,
} as const;

export type RegistrationClosedError = Readonly<{
  type: 'RegistrationClosedError';
  message: string;
  detail: {
    username: Username;
  };
}>;

export const RegistrationClosedError = {
  create: (username: Username): RegistrationClosedError => ({
    type: 'RegistrationClosedError',
    message: `The registration of "${username}" was rejected because the instance is not accepting this registration.`,
    detail: { username },
  }),
} as const;

export type NotInstanceAdminError = Readonly<{
  type: 'NotInstanceAdminError';
  message: string;
  detail: {
    userId: UserId;
  };
}>;

export const NotInstanceAdminError = {
  create: (userId: UserId): NotInstanceAdminError => ({
    type: 'NotInstanceAdminError',
    message: `The user "${userId}" is not an admin of the instance.`,
    detail: { userId },
  }),
} as const;

export type UsernameAlreadyTakenError = Readonly<{
  type: 'UsernameAlreadyTakenError';
  message: string;
  detail: {
    username: Username;
  };
}>;

export const UsernameAlreadyTakenError = {
  create: (username: Username): UsernameAlreadyTakenError => ({
    type: 'UsernameAlreadyTakenError',
    message: `The username "${username}" is already taken.`,
    detail: { username },
  }),
} as const;

export type UserNotFoundError = Readonly<{
  type: 'UserNotFoundError';
  message: string;
  detail: {
    username: Username;
  } | {
    userId: UserId;
  };
}>;

export const UserNotFoundError = {
  create: (detail: { username: Username } | { userId: UserId }): UserNotFoundError => ({
    type: 'UserNotFoundError',
    message: 'username' in detail
      ? `The user with username "${detail.username}" was not found.`
      : `The user with ID "${detail.userId}" was not found.`,
    detail,
  }),
} as const;

export type UserResolver = Agg.Resolver<UserId, User | undefined>;
export type UserResolverByUsername = Agg.Resolver<Username, User | undefined>;
export type AdminUsersResolver = Agg.Resolver<void, ReadonlyArray<User>>;
export type AdminExistsResolver = Agg.Resolver<void, boolean>;
export type UserWithLocalActor = Readonly<{
  user: User;
  actor: LocalActor | undefined;
}>;
export type UserWithLocalActorResolverByUsername = Agg.Resolver<Username, UserWithLocalActor | undefined>;
