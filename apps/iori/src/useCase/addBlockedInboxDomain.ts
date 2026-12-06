import { RA } from '@iwasa-kosui/result';

import {
  BlockedInboxDomain,
  type BlockedInboxDomainAddedStore,
  BlockedInboxDomainAlreadyAddedError,
  type BlockedInboxDomainResolver,
} from '../domain/blockedInboxDomain/blockedInboxDomain.ts';
import type { BlockedInboxDomainName } from '../domain/blockedInboxDomain/blockedInboxDomainName.ts';
import { Instant } from '../domain/instant/instant.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; domain: BlockedInboxDomainName }>;

export type AddBlockedInboxDomainUseCase = UseCase<
  Input,
  BlockedInboxDomain,
  NotInstanceAdminError | BlockedInboxDomainAlreadyAddedError
>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  blockedInboxDomainResolver: BlockedInboxDomainResolver;
  blockedInboxDomainAddedStore: BlockedInboxDomainAddedStore;
}>;

const create = (
  { isInstanceAdmin, blockedInboxDomainResolver, blockedInboxDomainAddedStore }: Deps,
): AddBlockedInboxDomainUseCase => {
  const run = async ({ actorUserId, domain }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    const existing = (await blockedInboxDomainResolver.resolve(domain)).val;
    if (existing !== undefined) {
      return RA.err(BlockedInboxDomainAlreadyAddedError.create(domain));
    }
    return RA.flow(
      RA.ok(BlockedInboxDomain.add({ domain, createdBy: actorUserId }, Instant.now())),
      RA.andThrough((event) => blockedInboxDomainAddedStore.store(event)),
      RA.map((event) => event.aggregateState),
    );
  };

  return { run };
};

export const AddBlockedInboxDomainUseCase = { create } as const;
