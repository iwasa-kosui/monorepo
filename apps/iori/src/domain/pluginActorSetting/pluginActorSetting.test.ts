import { describe, expect, it } from 'vitest';

import { ActorId } from '../actor/actorId.ts';
import { Instant } from '../instant/instant.ts';
import {
  PLUGIN_SECRET_VALUE_MAX_LENGTH,
  pluginActorSecretAad,
  PluginActorSetting,
  PluginId,
  PluginSecretValue,
} from './pluginActorSetting.ts';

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

  it('設定の変更は、現在の有効状態を状態に入れ、ペイロードに設定の値と更新日時を入れる', () => {
    const event = PluginActorSetting.changeSettings(
      { pluginId, actorId, enabled: true, settings: { nickname: 'kosui' } },
      Instant.orThrow(3_000),
    );

    expect(event.eventName).toBe('pluginActorSetting.settingsChanged');
    expect(event.aggregateId).toEqual({ pluginId, actorId });
    expect(event.aggregateState).toEqual({ pluginId, actorId, enabled: true, updatedAt: 3_000 });
    expect(event.eventPayload).toEqual({ pluginId, actorId, settings: { nickname: 'kosui' }, updatedAt: 3_000 });
  });

  it('秘密値の設定と削除のイベントは、名前と更新日時だけをペイロードに入れ、値を入れない', () => {
    const set = PluginActorSetting.setSecret(
      { pluginId, actorId, enabled: false, name: 'API_KEY' },
      Instant.orThrow(4_000),
    );
    const deleted = PluginActorSetting.deleteSecret(
      { pluginId, actorId, enabled: true, name: 'API_KEY' },
      Instant.orThrow(5_000),
    );

    expect(set.eventName).toBe('pluginActorSetting.secretSet');
    expect(set.eventPayload).toEqual({ pluginId, actorId, name: 'API_KEY', updatedAt: 4_000 });
    expect(set.aggregateState).toEqual({ pluginId, actorId, enabled: false, updatedAt: 4_000 });
    expect(deleted.eventName).toBe('pluginActorSetting.secretDeleted');
    expect(deleted.eventPayload).toEqual({ pluginId, actorId, name: 'API_KEY', updatedAt: 5_000 });
  });

  it('宣言できない形の名前では、秘密値のイベントを作らない', () => {
    expect(() =>
      PluginActorSetting.setSecret({ pluginId, actorId, enabled: true, name: 'api_key' }, Instant.orThrow(1))
    )
      .toThrow();
  });

  it('秘密値は、空文字と上限を超える長さを受け付けない', () => {
    expect(PluginSecretValue.parse('x').ok).toBe(true);
    expect(PluginSecretValue.parse('x'.repeat(PLUGIN_SECRET_VALUE_MAX_LENGTH)).ok).toBe(true);
    expect(PluginSecretValue.parse('').ok).toBe(false);
    expect(PluginSecretValue.parse('x'.repeat(PLUGIN_SECRET_VALUE_MAX_LENGTH + 1)).ok).toBe(false);
  });

  it('暗号化の AAD は、プラグインとアクターと名前の組ごとに異なる', () => {
    const base = { pluginId: 'one', actorId: 'a1', name: 'KEY' };

    expect(pluginActorSecretAad(base)).toBe('plugin_actor_settings:one:a1:KEY:v1');
    expect(
      new Set([
        pluginActorSecretAad(base),
        pluginActorSecretAad({ ...base, pluginId: 'two' }),
        pluginActorSecretAad({ ...base, actorId: 'a2' }),
        pluginActorSecretAad({ ...base, name: 'OTHER' }),
      ]).size,
    ).toBe(4);
  });

  it('設定が無いアクターは、無効として扱う（オプトイン）', () => {
    expect(PluginActorSetting.isEnabled(undefined)).toBe(false);
  });
});
