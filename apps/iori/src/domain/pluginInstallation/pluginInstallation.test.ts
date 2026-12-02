import { describe, expect, it } from 'vitest';

import { Instant } from '../instant/instant.ts';
import { PluginId } from '../pluginActorSetting/pluginActorSetting.ts';
import { PluginInstallation } from './pluginInstallation.ts';

const pluginId = PluginId.orThrow('sample-plugin');

describe('PluginInstallation', () => {
  it('有効にすると enabled のイベントを返し、集約 ID にプラグインの id を使う', () => {
    const event = PluginInstallation.change({ pluginId, enabled: true }, Instant.orThrow(1_000));

    expect(event.eventName).toBe('pluginInstallation.enabled');
    expect(event.aggregateId).toBe(pluginId);
    expect(event.aggregateState).toEqual({ pluginId, enabled: true, updatedAt: 1_000 });
  });

  it('無効にすると disabled のイベントを返す', () => {
    const event = PluginInstallation.change({ pluginId, enabled: false }, Instant.orThrow(2_000));

    expect(event.eventName).toBe('pluginInstallation.disabled');
    expect(event.aggregateState.enabled).toBe(false);
  });

  it('行が無いプラグインは、有効として扱う', () => {
    expect(PluginInstallation.isEnabled(undefined)).toBe(true);
  });
});
