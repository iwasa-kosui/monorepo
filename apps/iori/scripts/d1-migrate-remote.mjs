import { spawnSync } from 'node:child_process';

import { loadIoriPlugins, PLUGIN_MIGRATIONS_TABLE, preparePluginMigrations } from './plugin-migrations.mjs';
import { createDeploymentWorkerConfig } from './temporary-worker-config.mjs';

/** @param {string} configPath */
const applyRemote = (configPath) => {
  const result = spawnSync('pnpm', [
    'exec',
    'wrangler',
    'd1',
    'migrations',
    'apply',
    'DB',
    '--remote',
    '--config',
    configPath,
  ], { stdio: 'inherit', shell: false });
  if (result.status !== 0) {
    throw new Error(`pnpm exited with status ${result.status ?? 1}`);
  }
};

const config = await createDeploymentWorkerConfig();
let pluginConfig;
try {
  const prepared = preparePluginMigrations({ plugins: await loadIoriPlugins() });
  if (!prepared.ok) {
    throw new Error(`Plugin migrations are invalid:\n${prepared.errors.join('\n')}`);
  }
  applyRemote(config.path);
  if (prepared.count > 0) {
    pluginConfig = await createDeploymentWorkerConfig({
      d1Migrations: { dir: prepared.directory, table: PLUGIN_MIGRATIONS_TABLE },
    });
    applyRemote(pluginConfig.path);
  }
} finally {
  await pluginConfig?.cleanup();
  await config.cleanup();
}
