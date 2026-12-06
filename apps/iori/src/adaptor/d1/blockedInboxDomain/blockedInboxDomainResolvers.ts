import { RA } from '@iwasa-kosui/result';
import { asc, eq } from 'drizzle-orm';

import {
  type AllBlockedInboxDomainsResolver,
  BlockedInboxDomain,
  type BlockedInboxDomainResolver,
} from '../../../domain/blockedInboxDomain/blockedInboxDomain.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import type { IoriD1Db } from '../client.ts';
import { blockedInboxDomainsTable } from '../schema.ts';

const toBlockedInboxDomain = (row: typeof blockedInboxDomainsTable.$inferSelect): BlockedInboxDomain =>
  BlockedInboxDomain.orThrow({
    domain: row.domain,
    createdBy: row.createdBy,
    createdAt: Instant.orThrow(row.createdAt.getTime()),
  });

export const createD1BlockedInboxDomainResolver = (db: IoriD1Db): BlockedInboxDomainResolver => ({
  resolve: async (domain) => {
    const [row] = await db.select().from(blockedInboxDomainsTable)
      .where(eq(blockedInboxDomainsTable.domain, domain))
      .limit(1);
    return RA.ok(row === undefined ? undefined : toBlockedInboxDomain(row));
  },
});

export const createD1AllBlockedInboxDomainsResolver = (db: IoriD1Db): AllBlockedInboxDomainsResolver => ({
  resolve: async () => {
    const rows = await db.select().from(blockedInboxDomainsTable).orderBy(asc(blockedInboxDomainsTable.domain));
    return RA.ok(rows.map(toBlockedInboxDomain));
  },
});
