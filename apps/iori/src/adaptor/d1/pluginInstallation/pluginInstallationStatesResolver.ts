import { RA } from '@iwasa-kosui/result';

import type { PluginInstallationStatesResolver } from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type { IoriD1Db } from '../client.ts';
import { pluginInstallationsTable } from '../schema.ts';
import { toHealth } from './pluginInstallationHealthResolver.ts';
import { toInstallation } from './pluginInstallationResolver.ts';

export const createD1PluginInstallationStatesResolver = (db: IoriD1Db): PluginInstallationStatesResolver => ({
  resolve: async () => {
    const rows = await db.select().from(pluginInstallationsTable).orderBy(pluginInstallationsTable.pluginId);
    return RA.ok(rows.map((row) => ({ installation: toInstallation(row), health: toHealth(row) })));
  },
});
