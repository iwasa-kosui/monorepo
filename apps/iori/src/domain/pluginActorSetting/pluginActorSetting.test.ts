import { describe, expect, it } from 'vitest';

import { ActorId } from '../actor/actorId.ts';
import { Instant } from '../instant/instant.ts';
import { PluginActorSetting, PluginId } from './pluginActorSetting.ts';

const pluginId = PluginId.orThrow('sample-plugin');
const actorId = ActorId.generate();

describe('PluginActorSetting', () => {
  it('有効にすると enabled のイベントを返し、状態と集約 ID にプラグインとアクターを入れる', () => {
    const event = PluginActorSetting.change({ pluginId, actorId, enabled: true }, Instant.orThrow(1_000));

    expect(event.eventName).toBe('pluginActorSetting.enabled');
    expect(event.aggregateId).toEqual({ pluginId, actorId });
    expect(event.aggregateState).toEqual({ pluginId, actorId, enabled: true, updatedAt: 1_000 });
  });

  it('無効にすると disabled のイベントを返す', () => {
    const event = PluginActorSetting.change({ pluginId, actorId, enabled: false }, Instant.orThrow(2_000));

    expect(event.eventName).toBe('pluginActorSetting.disabled');
    expect(event.aggregateState.enabled).toBe(false);
  });

  it('設定が無いアクターは、無効として扱う（オプトイン）', () => {
    expect(PluginActorSetting.isEnabled(undefined)).toBe(false);
  });
});
