import { RA } from '@iwasa-kosui/result';

import type { BlockedInboxDomainAddedStore } from '../../../domain/blockedInboxDomain/blockedInboxDomain.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { blockedInboxDomainsTable, domainEventsTable } from '../schema.ts';

export const createD1BlockedInboxDomainAddedStore = (db: IoriD1Db): BlockedInboxDomainAddedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(blockedInboxDomainsTable).values({
          domain: event.aggregateState.domain,
          createdBy: event.aggregateState.createdBy,
          createdAt: new Date(event.aggregateState.createdAt),
        }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
