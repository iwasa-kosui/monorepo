import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';
import z from 'zod/v4';

import {
  PluginActorSettingEncryptedValue,
  type PluginActorSettingEncryptedValuesResolver,
} from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginActorSettingsTable } from '../schema.ts';

const columnZodType = z.record(z.string(), PluginActorSettingEncryptedValue.zodType);

export const createD1PluginActorSettingEncryptedValuesResolver = (
  db: IoriD1Db,
): PluginActorSettingEncryptedValuesResolver => ({
  resolve: async ({ pluginId, actorId }) => {
    const [row] = await db.select({ secrets: pluginActorSettingsTable.secrets }).from(pluginActorSettingsTable)
      .where(and(eq(pluginActorSettingsTable.pluginId, pluginId), eq(pluginActorSettingsTable.actorId, actorId)))
      .limit(1);
    return RA.ok(row === undefined ? {} : columnZodType.parse(JSON.parse(row.secrets)));
  },
});
