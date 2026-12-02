import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';

import {
  type PluginActorSettingValuesResolver,
  type PluginActorSettingValuesResolverByActorId,
  PluginId,
} from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { toPluginSettingsValues } from '../pluginSettingsColumn.ts';
import { pluginActorSettingsTable } from '../schema.ts';

export const createD1PluginActorSettingValuesResolver = (db: IoriD1Db): PluginActorSettingValuesResolver => ({
  resolve: async ({ pluginId, actorId }) => {
    const [row] = await db.select({ settings: pluginActorSettingsTable.settings }).from(pluginActorSettingsTable)
      .where(and(eq(pluginActorSettingsTable.pluginId, pluginId), eq(pluginActorSettingsTable.actorId, actorId)))
      .limit(1);
    return RA.ok(row === undefined ? {} : toPluginSettingsValues(row.settings));
  },
});

export const createD1PluginActorSettingValuesResolverByActorId = (
  db: IoriD1Db,
): PluginActorSettingValuesResolverByActorId => ({
  resolve: async (actorId) => {
    const rows = await db.select({
      pluginId: pluginActorSettingsTable.pluginId,
      settings: pluginActorSettingsTable.settings,
    }).from(pluginActorSettingsTable)
      .where(eq(pluginActorSettingsTable.actorId, actorId))
      .orderBy(pluginActorSettingsTable.pluginId);
    return RA.ok(rows.map((row) => ({
      pluginId: PluginId.orThrow(row.pluginId),
      settings: toPluginSettingsValues(row.settings),
    })));
  },
});
