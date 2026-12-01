import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { InviteId } from '../domain/registration/inviteId.ts';
import {
  InviteAlreadyUsedError,
  InviteNotFoundError,
  RegistrationInvite,
  type RegistrationInviteResolver,
  type RegistrationInviteRevokedStore,
} from '../domain/registration/registrationInvite.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; inviteId: InviteId }>;

export type RevokeRegistrationInviteUseCase = UseCase<
  Input,
  void,
  NotInstanceAdminError | InviteNotFoundError | InviteAlreadyUsedError
>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  registrationInviteResolver: RegistrationInviteResolver;
  registrationInviteRevokedStore: RegistrationInviteRevokedStore;
}>;

const create = (
  { isInstanceAdmin, registrationInviteResolver, registrationInviteRevokedStore }: Deps,
): RevokeRegistrationInviteUseCase => {
  const run = async ({ actorUserId, inviteId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    const invite = (await registrationInviteResolver.resolve(inviteId)).val;
    if (invite === undefined) {
      return RA.err(InviteNotFoundError.create(inviteId));
    }
    if (invite.revokedAt !== null && invite.redemption === null) {
      return RA.ok(undefined);
    }
    const revoked = RegistrationInvite.revoke(Instant.now())(invite);
    if (!revoked.ok) {
      return RA.err(revoked.err);
    }
    return registrationInviteRevokedStore.store(revoked.val);
  };

  return { run };
};

export const RevokeRegistrationInviteUseCase = { create } as const;
