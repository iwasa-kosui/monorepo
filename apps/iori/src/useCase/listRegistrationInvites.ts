import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { InviteId } from '../domain/registration/inviteId.ts';
import {
  RegistrationInvite,
  type RegistrationInvitesResolver,
  type RegistrationInviteStatus,
} from '../domain/registration/registrationInvite.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { Username } from '../domain/user/username.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

const LIST_LIMIT = 100;

type Input = Readonly<{ actorUserId: UserId }>;

export type RegistrationInviteSummary = Readonly<{
  id: InviteId;
  createdAt: Instant;
  expiresAt: Instant;
  status: RegistrationInviteStatus;
  usedByUsername: Username | null;
}>;

export type ListRegistrationInvitesUseCase = UseCase<
  Input,
  ReadonlyArray<RegistrationInviteSummary>,
  NotInstanceAdminError
>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  registrationInvitesResolver: RegistrationInvitesResolver;
}>;

const create = ({ isInstanceAdmin, registrationInvitesResolver }: Deps): ListRegistrationInvitesUseCase => {
  const run = async ({ actorUserId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    const now = Instant.now();
    return RA.flow(
      registrationInvitesResolver.resolve({ limit: LIST_LIMIT }),
      RA.map((items) =>
        items.map(({ invite, redeemedByUsername }): RegistrationInviteSummary => ({
          id: invite.id,
          createdAt: invite.createdAt,
          expiresAt: invite.expiresAt,
          status: RegistrationInvite.statusOf(invite, now),
          usedByUsername: redeemedByUsername ?? null,
        }))
      ),
    );
  };

  return { run };
};

export const ListRegistrationInvitesUseCase = { create } as const;
