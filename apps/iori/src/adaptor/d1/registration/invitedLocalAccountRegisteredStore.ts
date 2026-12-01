import { RA } from '@iwasa-kosui/result';

import {
  InvalidInviteError,
  type InvitedLocalAccountRegisteredStore,
} from '../../../domain/registration/registrationInvite.ts';
import { RegistrationClosedError, UsernameAlreadyTakenError } from '../../../domain/user/user.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, registrationInviteRedemptionsTable } from '../schema.ts';
import { localAccountStatements } from '../user/localAccountRegisteredStore.ts';
import { isSingleAdminUniqueViolation, isUsernameUniqueViolation } from '../user/userCreatedStore.ts';

const redemptionUniqueViolation = 'UNIQUE constraint failed: registration_invite_redemptions.inviteId';

const isRedemptionUniqueViolation = (error: unknown): boolean => {
  for (let current = error; current instanceof Error; current = current.cause) {
    if (current.message.includes(redemptionUniqueViolation)) return true;
  }
  return false;
};

export const createD1InvitedLocalAccountRegisteredStore = (db: IoriD1Db): InvitedLocalAccountRegisteredStore => ({
  store: async ({ registered, redeemed }) => {
    try {
      await runBatch(db, [
        ...localAccountStatements(db, registered),
        db.insert(registrationInviteRedemptionsTable).values({
          inviteId: redeemed.eventPayload.id,
          userId: redeemed.eventPayload.userId,
          redeemedAt: new Date(redeemed.eventPayload.redeemedAt),
        }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(redeemed)),
      ]);
    } catch (error) {
      if (isRedemptionUniqueViolation(error)) return RA.err(InvalidInviteError.create());
      const { username } = registered.userCreated.aggregateState;
      if (isSingleAdminUniqueViolation(error)) return RA.err(RegistrationClosedError.create(username));
      if (isUsernameUniqueViolation(error)) return RA.err(UsernameAlreadyTakenError.create(username));
      throw error;
    }
    return RA.ok(undefined);
  },
});
