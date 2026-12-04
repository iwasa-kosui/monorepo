import { RA } from '@iwasa-kosui/result';
import { desc, eq } from 'drizzle-orm';

import type { PluginFailuresResolver } from '../../../plugin/pluginEventCursor.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginFailuresTable } from '../schema.ts';

export const createD1PluginFailuresResolver = (db: IoriD1Db): PluginFailuresResolver => ({
  resolve: async ({ pluginId, limit }) => {
    const rows = await db.select().from(pluginFailuresTable)
      .where(eq(pluginFailuresTable.pluginId, pluginId))
      .orderBy(desc(pluginFailuresTable.recordedAt), desc(pluginFailuresTable.id))
      .limit(limit);
    return RA.ok(rows.map((row) => ({
      id: row.id,
      pluginId: row.pluginId,
      handlerName: row.handlerName,
      reason: row.reason,
      skippedFrom: { occurredAt: row.skippedFromOccurredAt.getTime(), eventId: row.skippedFromEventId },
      skippedTo: { occurredAt: row.skippedToOccurredAt.getTime(), eventId: row.skippedToEventId },
      recordedAt: row.recordedAt.getTime(),
    })));
  },
});
