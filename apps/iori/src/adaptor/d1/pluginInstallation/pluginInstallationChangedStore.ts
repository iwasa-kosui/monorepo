import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type { PluginInstallationChangedStore } from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, pluginInstallationsTable } from '../schema.ts';

export const createD1PluginInstallationChangedStore = (db: IoriD1Db): PluginInstallationChangedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(pluginInstallationsTable)
          .values({
            pluginId: event.aggregateState.pluginId,
            enabled: event.aggregateState.enabled,
            updatedAt: new Date(event.aggregateState.updatedAt),
          })
          .onConflictDoUpdate({
            target: pluginInstallationsTable.pluginId,
            set: {
              enabled: sql`excluded.enabled`,
              updatedAt: sql`excluded.updated_at`,
            },
          }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
