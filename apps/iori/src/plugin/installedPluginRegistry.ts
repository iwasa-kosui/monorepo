import ioriConfig from '../../iori.config.ts';
import { PluginRegistry } from './pluginRegistry.ts';

export const installedPluginRegistry = PluginRegistry.build(ioriConfig.plugins);
for (const rejection of installedPluginRegistry.rejections) console.error('iori plugin rejected.', rejection);
