import { RA } from '@iwasa-kosui/result';

import {
  BlockedInboxDomain,
  BlockedInboxDomainNotFoundError,
  type BlockedInboxDomainRemovedStore,
  type BlockedInboxDomainResolver,
} from '../domain/blockedInboxDomain/blockedInboxDomain.ts';
import type { BlockedInboxDomainName } from '../domain/blockedInboxDomain/blockedInboxDomainName.ts';
import { Instant } from '../domain/instant/instant.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; domain: BlockedInboxDomainName }>;

export type RemoveBlockedInboxDomainUseCase = UseCase<
  Input,
  void,
  NotInstanceAdminError | BlockedInboxDomainNotFoundError
>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  blockedInboxDomainResolver: BlockedInboxDomainResolver;
  blockedInboxDomainRemovedStore: BlockedInboxDomainRemovedStore;
}>;

const create = (
  { isInstanceAdmin, blockedInboxDomainResolver, blockedInboxDomainRemovedStore }: Deps,
): RemoveBlockedInboxDomainUseCase => {
  const run = async ({ actorUserId, domain }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    const blocked = (await blockedInboxDomainResolver.resolve(domain)).val;
    if (blocked === undefined) {
      return RA.err(BlockedInboxDomainNotFoundError.create(domain));
    }
    return blockedInboxDomainRemovedStore.store(BlockedInboxDomain.remove(blocked, Instant.now()));
  };

  return { run };
};

export const RemoveBlockedInboxDomainUseCase = { create } as const;
