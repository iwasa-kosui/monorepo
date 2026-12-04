import { RA } from '@iwasa-kosui/result';
import { and, eq, exists, gt, sql } from 'drizzle-orm';

import type { PluginInstallationResumedStore } from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { guardedInsert } from '../guardedInsert.ts';
import { runBatchChanges } from '../runBatch.ts';
import { domainEventsTable, pluginInstallationsTable } from '../schema.ts';

export const createD1PluginInstallationResumedStore = (db: IoriD1Db): PluginInstallationResumedStore => ({
  store: async (event) => {
    const stillSuspended = and(
      eq(pluginInstallationsTable.pluginId, event.aggregateId),
      eq(pluginInstallationsTable.suspendedUntil, new Date(event.eventPayload.previousSuspendedUntil)),
      gt(pluginInstallationsTable.suspendedUntil, new Date(event.eventPayload.resumedAt)),
    );
    const [, resumed] = await runBatchChanges(db, [
      guardedInsert(
        db,
        domainEventsTable,
        toD1DomainEventRow(event),
        exists(db.select({ n: sql`1` }).from(pluginInstallationsTable).where(stillSuspended)),
      ),
      db.update(pluginInstallationsTable)
        .set({
          consecutiveFailures: 0,
          suspendedUntil: null,
          updatedAt: new Date(event.aggregateState.updatedAt),
        })
        .where(stillSuspended),
    ]);
    return RA.ok((resumed ?? 0) > 0);
  },
});
