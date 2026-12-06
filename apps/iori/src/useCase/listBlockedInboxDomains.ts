import { RA } from '@iwasa-kosui/result';

import type {
  AllBlockedInboxDomainsResolver,
  BlockedInboxDomain,
} from '../domain/blockedInboxDomain/blockedInboxDomain.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId }>;

export type ListBlockedInboxDomainsUseCase = UseCase<
  Input,
  ReadonlyArray<BlockedInboxDomain>,
  NotInstanceAdminError
>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  allBlockedInboxDomainsResolver: AllBlockedInboxDomainsResolver;
}>;

const create = ({ isInstanceAdmin, allBlockedInboxDomainsResolver }: Deps): ListBlockedInboxDomainsUseCase => {
  const run = async ({ actorUserId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    return allBlockedInboxDomainsResolver.resolve();
  };

  return { run };
};

export const ListBlockedInboxDomainsUseCase = { create } as const;
