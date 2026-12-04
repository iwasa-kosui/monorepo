import { RA } from '@iwasa-kosui/result';
import { and, eq, gt } from 'drizzle-orm';

import type { PluginInstallationResumedStore } from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { domainEventsTable, pluginInstallationsTable } from '../schema.ts';

export const createD1PluginInstallationResumedStore = (db: IoriD1Db): PluginInstallationResumedStore => ({
  store: async (...events) => {
    for (const event of events) {
      const resumed = await db.update(pluginInstallationsTable)
        .set({
          consecutiveFailures: 0,
          suspendedUntil: null,
          updatedAt: new Date(event.aggregateState.updatedAt),
        })
        .where(and(
          eq(pluginInstallationsTable.pluginId, event.aggregateId),
          eq(pluginInstallationsTable.suspendedUntil, new Date(event.eventPayload.previousSuspendedUntil)),
          gt(pluginInstallationsTable.suspendedUntil, new Date(event.eventPayload.resumedAt)),
        ))
        .returning({ pluginId: pluginInstallationsTable.pluginId });
      if (resumed.length === 0) continue;
      await db.insert(domainEventsTable).values(toD1DomainEventRow(event));
    }
    return RA.ok(undefined);
  },
});
