import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';

import { ActorId } from '../../../domain/actor/actorId.ts';
import type { PluginEnabledLocalActorsResolver } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import { UserId } from '../../../domain/user/userId.ts';
import type { IoriD1Db } from '../client.ts';
import { actorsTable, localActorsTable, pluginActorSettingsTable } from '../schema.ts';

export const createD1PluginEnabledLocalActorsResolver = (db: IoriD1Db): PluginEnabledLocalActorsResolver => ({
  resolve: async (pluginId) => {
    const rows = await db.select({
      actorId: pluginActorSettingsTable.actorId,
      userId: localActorsTable.userId,
      uri: actorsTable.uri,
    }).from(pluginActorSettingsTable)
      .innerJoin(localActorsTable, eq(localActorsTable.actorId, pluginActorSettingsTable.actorId))
      .innerJoin(actorsTable, eq(actorsTable.actorId, pluginActorSettingsTable.actorId))
      .where(and(eq(pluginActorSettingsTable.pluginId, pluginId), eq(pluginActorSettingsTable.enabled, true)))
      .orderBy(pluginActorSettingsTable.actorId);
    return RA.ok(rows.map((row) => ({
      actorId: ActorId.orThrow(row.actorId),
      userId: UserId.orThrow(row.userId),
      uri: row.uri,
    })));
  },
});
