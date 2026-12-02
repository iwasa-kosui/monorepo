import type { PluginLogger } from '@iwasa-kosui/iori-plugin-api';

export const createConsolePluginLogger = (pluginId: string): PluginLogger => ({
  info: (message, fields) => console.info(`iori plugin "${pluginId}": ${message}`, fields ?? {}),
  warn: (message, fields) => console.warn(`iori plugin "${pluginId}": ${message}`, fields ?? {}),
  error: (message, fields) => console.error(`iori plugin "${pluginId}": ${message}`, fields ?? {}),
});
