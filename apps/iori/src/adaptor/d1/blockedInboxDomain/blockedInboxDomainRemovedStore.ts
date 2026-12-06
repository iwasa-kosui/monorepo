import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import type { BlockedInboxDomainRemovedStore } from '../../../domain/blockedInboxDomain/blockedInboxDomain.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { blockedInboxDomainsTable, domainEventsTable } from '../schema.ts';

export const createD1BlockedInboxDomainRemovedStore = (db: IoriD1Db): BlockedInboxDomainRemovedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.delete(blockedInboxDomainsTable).where(eq(blockedInboxDomainsTable.domain, event.eventPayload.domain)),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
