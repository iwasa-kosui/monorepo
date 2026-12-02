import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import ioriConfig from '../../iori.config.ts';
import { collectPluginMigrations } from '../../scripts/plugin-migrations.mjs';
import { PluginRegistry } from './pluginRegistry.ts';

describe('iori.config.ts', () => {
  it('列挙したプラグインがすべて検証を通る（除外されるプラグインが 0 件）', () => {
    const registry = PluginRegistry.build(ioriConfig.plugins);

    expect(registry.rejections).toEqual([]);
  });

  it('列挙したプラグインの移行ファイルがすべて検査を通る', () => {
    const collected = collectPluginMigrations({
      plugins: ioriConfig.plugins,
      baseDir: fileURLToPath(new URL('../..', import.meta.url)),
    });

    expect(collected.ok ? [] : collected.errors).toEqual([]);
  });
});
