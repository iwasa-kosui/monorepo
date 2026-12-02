import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import { PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type {
  PluginInstallationSettingsValuesListResolver,
  PluginInstallationSettingsValuesResolver,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { toPluginSettingsValues } from '../pluginSettingsColumn.ts';
import { pluginInstallationsTable } from '../schema.ts';

export const createD1PluginInstallationSettingsValuesResolver = (
  db: IoriD1Db,
): PluginInstallationSettingsValuesResolver => ({
  resolve: async (pluginId) => {
    const [row] = await db.select({ settings: pluginInstallationsTable.settings }).from(pluginInstallationsTable)
      .where(eq(pluginInstallationsTable.pluginId, pluginId))
      .limit(1);
    return RA.ok(row === undefined ? {} : toPluginSettingsValues(row.settings));
  },
});

export const createD1PluginInstallationSettingsValuesListResolver = (
  db: IoriD1Db,
): PluginInstallationSettingsValuesListResolver => ({
  resolve: async () => {
    const rows = await db.select({
      pluginId: pluginInstallationsTable.pluginId,
      settings: pluginInstallationsTable.settings,
    }).from(pluginInstallationsTable).orderBy(pluginInstallationsTable.pluginId);
    return RA.ok(rows.map((row) => ({
      pluginId: PluginId.orThrow(row.pluginId),
      settings: toPluginSettingsValues(row.settings),
    })));
  },
});
