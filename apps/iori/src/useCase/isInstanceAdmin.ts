import type { UserResolver } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';

export type IsInstanceAdmin = (userId: UserId | undefined) => Promise<boolean>;

type Deps = Readonly<{
  userResolver: UserResolver;
}>;

const create = ({ userResolver }: Deps): IsInstanceAdmin => async (userId) => {
  if (userId === undefined) return false;
  const user = await userResolver.resolve(userId);
  return user.val?.role === 'admin';
};

export const IsInstanceAdmin = { create } as const;
