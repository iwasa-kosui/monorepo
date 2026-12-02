import { RA } from '@iwasa-kosui/result';
import { and, eq, ne, sql } from 'drizzle-orm';

import type {
  PluginFailureCounter,
  PluginInstallationSuspendedStore,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, pluginInstallationsTable } from '../schema.ts';

export const createD1PluginFailureCounter = (db: IoriD1Db): PluginFailureCounter => ({
  recordSuccess: async (pluginId) => {
    await db.update(pluginInstallationsTable)
      .set({ consecutiveFailures: 0 })
      .where(and(eq(pluginInstallationsTable.pluginId, pluginId), ne(pluginInstallationsTable.consecutiveFailures, 0)));
    return RA.ok(undefined);
  },
  recordFailure: async (pluginId, now) => {
    const [row] = await db.insert(pluginInstallationsTable)
      .values({ pluginId, enabled: true, updatedAt: new Date(now), consecutiveFailures: 1 })
      .onConflictDoUpdate({
        target: pluginInstallationsTable.pluginId,
        set: { consecutiveFailures: sql`${pluginInstallationsTable.consecutiveFailures} + 1` },
      })
      .returning({ consecutiveFailures: pluginInstallationsTable.consecutiveFailures });
    return RA.ok(row?.consecutiveFailures ?? 1);
  },
});

export const createD1PluginInstallationSuspendedStore = (db: IoriD1Db): PluginInstallationSuspendedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.update(pluginInstallationsTable)
          .set({ consecutiveFailures: 0, suspendedUntil: new Date(event.eventPayload.suspendedUntil) })
          .where(eq(pluginInstallationsTable.pluginId, event.aggregateId)),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
