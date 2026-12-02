import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type {
  PluginActorSettingSecretDeletedStore,
  PluginActorSettingSecretSetStore,
} from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, pluginActorSettingsTable } from '../schema.ts';

const jsonPathOf = (name: string): string => `$."${name}"`;

export const createD1PluginActorSettingSecretSetStore = (db: IoriD1Db): PluginActorSettingSecretSetStore => ({
  store: async (event, encrypted) => {
    const { pluginId, actorId, name } = event.eventPayload;
    const valueJson = JSON.stringify(encrypted);
    await runBatch(db, [
      db.insert(pluginActorSettingsTable)
        .values({
          pluginId,
          actorId,
          enabled: event.aggregateState.enabled,
          secrets: JSON.stringify({ [name]: encrypted }),
          updatedAt: new Date(event.eventPayload.updatedAt),
        })
        .onConflictDoUpdate({
          target: [pluginActorSettingsTable.pluginId, pluginActorSettingsTable.actorId],
          set: {
            secrets: sql`json_set(${pluginActorSettingsTable.secrets}, ${jsonPathOf(name)}, json(${valueJson}))`,
            updatedAt: sql`excluded.updated_at`,
          },
        }),
      db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
    ]);
    return RA.ok(undefined);
  },
});

export const createD1PluginActorSettingSecretDeletedStore = (db: IoriD1Db): PluginActorSettingSecretDeletedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(pluginActorSettingsTable)
          .values({
            pluginId: event.eventPayload.pluginId,
            actorId: event.eventPayload.actorId,
            enabled: event.aggregateState.enabled,
            updatedAt: new Date(event.eventPayload.updatedAt),
          })
          .onConflictDoUpdate({
            target: [pluginActorSettingsTable.pluginId, pluginActorSettingsTable.actorId],
            set: {
              secrets: sql`json_remove(${pluginActorSettingsTable.secrets}, ${jsonPathOf(event.eventPayload.name)})`,
              updatedAt: sql`excluded.updated_at`,
            },
          }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
