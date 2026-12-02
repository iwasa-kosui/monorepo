import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';

import { ActorId } from '../../../domain/actor/actorId.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import {
  type PluginActorSetting,
  type PluginActorSettingResolver,
  type PluginActorSettingsResolverByActorId,
  PluginId,
} from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginActorSettingsTable } from '../schema.ts';

const toSetting = (row: typeof pluginActorSettingsTable.$inferSelect): PluginActorSetting => ({
  pluginId: PluginId.orThrow(row.pluginId),
  actorId: ActorId.orThrow(row.actorId),
  enabled: row.enabled,
  updatedAt: Instant.orThrow(row.updatedAt.getTime()),
});

export const createD1PluginActorSettingResolver = (db: IoriD1Db): PluginActorSettingResolver => ({
  resolve: async ({ pluginId, actorId }) => {
    const [row] = await db.select().from(pluginActorSettingsTable)
      .where(and(eq(pluginActorSettingsTable.pluginId, pluginId), eq(pluginActorSettingsTable.actorId, actorId)))
      .limit(1);
    return RA.ok(row === undefined ? undefined : toSetting(row));
  },
});

export const createD1PluginActorSettingsResolverByActorId = (db: IoriD1Db): PluginActorSettingsResolverByActorId => ({
  resolve: async (actorId) => {
    const rows = await db.select().from(pluginActorSettingsTable)
      .where(eq(pluginActorSettingsTable.actorId, actorId))
      .orderBy(pluginActorSettingsTable.pluginId);
    return RA.ok(rows.map(toSetting));
  },
});
