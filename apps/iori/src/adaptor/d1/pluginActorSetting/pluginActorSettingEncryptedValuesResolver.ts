import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';
import z from 'zod/v4';

import {
  PluginActorSettingEncryptedValue,
  type PluginActorSettingEncryptedValues,
  type PluginActorSettingEncryptedValuesResolver,
} from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginActorSettingsTable } from '../schema.ts';

const columnZodType = z.record(z.string(), PluginActorSettingEncryptedValue.zodType);

const parseColumn = (column: string): PluginActorSettingEncryptedValues | undefined => {
  try {
    const parsed = columnZodType.safeParse(JSON.parse(column));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

export const createD1PluginActorSettingEncryptedValuesResolver = (
  db: IoriD1Db,
): PluginActorSettingEncryptedValuesResolver => ({
  resolve: async ({ pluginId, actorId }) => {
    const [row] = await db.select({ secrets: pluginActorSettingsTable.secrets }).from(pluginActorSettingsTable)
      .where(and(eq(pluginActorSettingsTable.pluginId, pluginId), eq(pluginActorSettingsTable.actorId, actorId)))
      .limit(1);
    if (row === undefined) return RA.ok({});
    const values = parseColumn(row.secrets);
    if (values === undefined) {
      console.warn(JSON.stringify({ event: 'plugin_actor_secrets_column_invalid', pluginId, actorId }));
      return RA.ok({});
    }
    return RA.ok(values);
  },
});
