import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import { Instant } from '../../../domain/instant/instant.ts';
import { PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type {
  PluginInstallationHealth,
  PluginInstallationHealthResolver,
  PluginInstallationHealthsResolver,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginInstallationsTable } from '../schema.ts';

export const toHealth = (row: typeof pluginInstallationsTable.$inferSelect): PluginInstallationHealth => ({
  pluginId: PluginId.orThrow(row.pluginId),
  consecutiveFailures: row.consecutiveFailures,
  suspendedUntil: row.suspendedUntil === null ? undefined : Instant.orThrow(row.suspendedUntil.getTime()),
});

export const createD1PluginInstallationHealthResolver = (db: IoriD1Db): PluginInstallationHealthResolver => ({
  resolve: async (pluginId) => {
    const [row] = await db.select().from(pluginInstallationsTable)
      .where(eq(pluginInstallationsTable.pluginId, pluginId))
      .limit(1);
    return RA.ok(row === undefined ? undefined : toHealth(row));
  },
});

export const createD1PluginInstallationHealthsResolver = (db: IoriD1Db): PluginInstallationHealthsResolver => ({
  resolve: async () => {
    const rows = await db.select().from(pluginInstallationsTable).orderBy(pluginInstallationsTable.pluginId);
    return RA.ok(rows.map(toHealth));
  },
});
