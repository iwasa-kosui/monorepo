import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type { PluginActorSettingSettingsChangedStore } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, pluginActorSettingsTable } from '../schema.ts';

export const createD1PluginActorSettingSettingsChangedStore = (
  db: IoriD1Db,
): PluginActorSettingSettingsChangedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(pluginActorSettingsTable)
          .values({
            pluginId: event.eventPayload.pluginId,
            actorId: event.eventPayload.actorId,
            enabled: event.aggregateState.enabled,
            settings: JSON.stringify(event.eventPayload.settings),
            updatedAt: new Date(event.eventPayload.updatedAt),
          })
          .onConflictDoUpdate({
            target: [pluginActorSettingsTable.pluginId, pluginActorSettingsTable.actorId],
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
