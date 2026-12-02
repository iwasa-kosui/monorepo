import { RA } from '@iwasa-kosui/result';
import { sql } from 'drizzle-orm';

import type { InstanceSettingsSavedStore } from '../../../domain/instanceSettings/instanceSettings.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, instanceSettingsTable } from '../schema.ts';

export const createD1InstanceSettingsSavedStore = (db: IoriD1Db): InstanceSettingsSavedStore => ({
  store: async (...events) => {
    await runBatch(
      db,
      events.flatMap((event) => [
        db.insert(instanceSettingsTable)
          .values({
            id: event.aggregateId.id,
            ...event.aggregateState,
            updatedAt: new Date(event.occurredAt),
          })
          .onConflictDoUpdate({
            target: instanceSettingsTable.id,
            set: {
              siteName: sql`excluded.site_name`,
              siteDescription: sql`excluded.site_description`,
              aboutText: sql`excluded.about_text`,
              timeZone: sql`excluded.time_zone`,
              locale: sql`excluded.locale`,
              botPersona: sql`excluded.bot_persona`,
              updatedAt: sql`excluded.updated_at`,
            },
          }),
        db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
      ]),
    );
    return RA.ok(undefined);
  },
});
