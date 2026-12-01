import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type { RegistrationModeChangedStore } from '../../../domain/registration/registrationPolicy.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, registrationPolicyTable } from '../schema.ts';

export const createD1RegistrationModeChangedStore = (db: IoriD1Db): RegistrationModeChangedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(registrationPolicyTable)
          .values({
            id: 1,
            mode: event.aggregateState.mode,
            updatedAt: new Date(event.aggregateState.updatedAt),
          })
          .onConflictDoUpdate({
            target: registrationPolicyTable.id,
            set: {
              mode: sql`excluded.mode`,
              updatedAt: sql`excluded.updatedAt`,
            },
          }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
