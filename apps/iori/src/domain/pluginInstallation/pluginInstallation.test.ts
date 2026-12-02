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

  it('設定の変更は、現在の有効状態を状態に入れ、ペイロードに設定の値と更新日時を入れる', () => {
    const event = PluginInstallation.changeSettings(
      { pluginId, enabled: false, settings: { greeting: 'hi', limit: 3 } },
      Instant.orThrow(3_000),
    );

    expect(event.eventName).toBe('pluginInstallation.settingsChanged');
    expect(event.aggregateId).toBe(pluginId);
    expect(event.aggregateState).toEqual({ pluginId, enabled: false, updatedAt: 3_000 });
    expect(event.eventPayload).toEqual({ pluginId, settings: { greeting: 'hi', limit: 3 }, updatedAt: 3_000 });
  });

  it('行が無いプラグインは、有効として扱う', () => {
    expect(PluginInstallation.isEnabled(undefined)).toBe(true);
  });

  it('停止のイベントは、現在から 1 時間後を停止の期限にして、最後のエラーを 300 文字までに切り詰める', () => {
    const event = PluginInstallation.suspend({ pluginId, lastError: 'x'.repeat(1_000) }, Instant.orThrow(5_000));

    expect(event.eventName).toBe('pluginInstallation.suspended');
    expect(event.aggregateId).toBe(pluginId);
    expect(event.eventPayload).toEqual({ suspendedUntil: 3_605_000, lastError: 'x'.repeat(300) });
  });

  it('停止の期限がまだ先のときだけ停止中とし、期限ちょうど、期限後、行なし、期限なしは停止中としない', () => {
    const health = (suspendedUntil: number | undefined) => ({
      pluginId,
      consecutiveFailures: 0,
      suspendedUntil: suspendedUntil === undefined ? undefined : Instant.orThrow(suspendedUntil),
    });
    const now = Instant.orThrow(1_000);

    expect(PluginInstallation.isSuspended(health(1_001), now)).toBe(true);
    expect(PluginInstallation.isSuspended(health(1_000), now)).toBe(false);
    expect(PluginInstallation.isSuspended(health(999), now)).toBe(false);
    expect(PluginInstallation.isSuspended(health(undefined), now)).toBe(false);
    expect(PluginInstallation.isSuspended(undefined, now)).toBe(false);
  });
});
