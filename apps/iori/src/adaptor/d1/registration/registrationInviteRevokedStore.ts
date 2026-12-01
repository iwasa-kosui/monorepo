import { RA } from '@iwasa-kosui/result';
import { and, eq, isNull } from 'drizzle-orm';

import type { RegistrationInviteRevokedStore } from '../../../domain/registration/registrationInvite.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, registrationInvitesTable } from '../schema.ts';

export const createD1RegistrationInviteRevokedStore = (db: IoriD1Db): RegistrationInviteRevokedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.update(registrationInvitesTable)
          .set({ revokedAt: new Date(event.eventPayload.revokedAt) })
          .where(
            and(eq(registrationInvitesTable.id, event.eventPayload.id), isNull(registrationInvitesTable.revokedAt)),
          ),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
