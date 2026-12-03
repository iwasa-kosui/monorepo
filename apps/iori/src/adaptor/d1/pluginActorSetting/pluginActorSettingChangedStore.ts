import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type { PluginActorSettingChangedStore } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, pluginActorSettingsTable } from '../schema.ts';

export const createD1PluginActorSettingChangedStore = (db: IoriD1Db): PluginActorSettingChangedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(pluginActorSettingsTable)
          .values({
            pluginId: event.aggregateState.pluginId,
            actorId: event.aggregateState.actorId,
            enabled: event.aggregateState.enabled,
            updatedAt: new Date(event.aggregateState.updatedAt),
          })
          .onConflictDoUpdate({
            target: [pluginActorSettingsTable.pluginId, pluginActorSettingsTable.actorId],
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
