import { RA } from '@iwasa-kosui/result';

import type { RegistrationInviteIssuedStore } from '../../../domain/registration/registrationInvite.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, registrationInvitesTable } from '../schema.ts';

export const createD1RegistrationInviteIssuedStore = (db: IoriD1Db): RegistrationInviteIssuedStore => ({
  store: async ({ issued, tokenHash }) => {
    const invite = issued.aggregateState;
    await runBatch(db, [
      db.insert(registrationInvitesTable).values({
        id: invite.id,
        tokenHash,
        createdBy: invite.createdBy,
        createdAt: new Date(invite.createdAt),
        expiresAt: new Date(invite.expiresAt),
        revokedAt: null,
      }),
      db.insert(domainEventsTable).values(toD1DomainEventRow(issued)),
    ]);
    return RA.ok(undefined);
  },
});
