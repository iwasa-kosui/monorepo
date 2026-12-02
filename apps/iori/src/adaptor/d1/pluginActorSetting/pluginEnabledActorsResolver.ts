import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';

import { ActorId } from '../../../domain/actor/actorId.ts';
import type { PluginEnabledActorsResolver } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginActorSettingsTable } from '../schema.ts';

export const createD1PluginEnabledActorsResolver = (db: IoriD1Db): PluginEnabledActorsResolver => ({
  resolve: async (pluginId) => {
    const rows = await db.select({ actorId: pluginActorSettingsTable.actorId }).from(pluginActorSettingsTable)
      .where(and(eq(pluginActorSettingsTable.pluginId, pluginId), eq(pluginActorSettingsTable.enabled, true)))
      .orderBy(pluginActorSettingsTable.actorId);
    return RA.ok(rows.map((row) => ActorId.orThrow(row.actorId)));
  },
});
