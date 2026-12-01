import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { InviteId } from '../domain/registration/inviteId.ts';
import { InviteToken } from '../domain/registration/inviteToken.ts';
import { RegistrationInvite, type RegistrationInviteIssuedStore } from '../domain/registration/registrationInvite.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId }>;

type Ok = Readonly<{
  id: InviteId;
  token: InviteToken;
  expiresAt: Instant;
}>;

export type IssueRegistrationInviteUseCase = UseCase<Input, Ok, NotInstanceAdminError>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  registrationInviteIssuedStore: RegistrationInviteIssuedStore;
}>;

const create = ({ isInstanceAdmin, registrationInviteIssuedStore }: Deps): IssueRegistrationInviteUseCase => {
  const run = async ({ actorUserId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    const token = InviteToken.generate();
    const issuance = RegistrationInvite.issue(Instant.now())({
      createdBy: actorUserId,
      tokenHash: await InviteToken.hash(token),
    });
    return RA.flow(
      registrationInviteIssuedStore.store(issuance),
      RA.map(() => ({
        id: issuance.issued.aggregateState.id,
        token,
        expiresAt: issuance.issued.aggregateState.expiresAt,
      })),
    );
  };

  return { run };
};

export const IssueRegistrationInviteUseCase = { create } as const;
