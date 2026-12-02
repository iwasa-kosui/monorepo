import { describe, expect, it } from 'vitest';

import ioriConfig from '../../iori.config.ts';
import { PluginRegistry } from './pluginRegistry.ts';

describe('iori.config.ts', () => {
  it('列挙したプラグインがすべて検証を通る（除外されるプラグインが 0 件）', () => {
    const registry = PluginRegistry.build(ioriConfig.plugins);

    expect(registry.rejections).toEqual([]);
  });
});
