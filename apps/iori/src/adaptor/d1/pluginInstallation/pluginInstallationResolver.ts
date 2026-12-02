import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import { Instant } from '../../../domain/instant/instant.ts';
import { PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type {
  PluginInstallation,
  PluginInstallationResolver,
  PluginInstallationsResolver,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginInstallationsTable } from '../schema.ts';

export const toInstallation = (row: typeof pluginInstallationsTable.$inferSelect): PluginInstallation => ({
  pluginId: PluginId.orThrow(row.pluginId),
  enabled: row.enabled,
  updatedAt: Instant.orThrow(row.updatedAt.getTime()),
});

export const createD1PluginInstallationResolver = (db: IoriD1Db): PluginInstallationResolver => ({
  resolve: async (pluginId) => {
    const [row] = await db.select().from(pluginInstallationsTable)
      .where(eq(pluginInstallationsTable.pluginId, pluginId))
      .limit(1);
    return RA.ok(row === undefined ? undefined : toInstallation(row));
  },
});

export const createD1PluginInstallationsResolver = (db: IoriD1Db): PluginInstallationsResolver => ({
  resolve: async () => {
    const rows = await db.select().from(pluginInstallationsTable).orderBy(pluginInstallationsTable.pluginId);
    return RA.ok(rows.map(toInstallation));
  },
});
