import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type { PluginInstallationSettingsChangedStore } from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, pluginInstallationsTable } from '../schema.ts';

export const createD1PluginInstallationSettingsChangedStore = (
  db: IoriD1Db,
): PluginInstallationSettingsChangedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(pluginInstallationsTable)
          .values({
            pluginId: event.eventPayload.pluginId,
            enabled: event.aggregateState.enabled,
            settings: JSON.stringify(event.eventPayload.settings),
            updatedAt: new Date(event.eventPayload.updatedAt),
          })
          .onConflictDoUpdate({
            target: pluginInstallationsTable.pluginId,
            set: {
              settings: sql`excluded.settings`,
              updatedAt: sql`excluded.updated_at`,
            },
          }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
