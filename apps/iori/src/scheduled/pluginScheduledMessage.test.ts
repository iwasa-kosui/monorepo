import { describe, expect, it } from 'vitest';

import { ActorId } from '../domain/actor/actorId.ts';
import { PluginScheduledMessage } from './pluginScheduledMessage.ts';

describe('PluginScheduledMessage', () => {
  it('アクターを指定しないメッセージは、actorId のキーを持たずに、そのまま読み戻せる', () => {
    const message = PluginScheduledMessage.create({ pluginId: 'sample', taskName: 'sync', scheduledTime: 1_000 });

    expect(Object.hasOwn(message, 'actorId')).toBe(false);
    expect(PluginScheduledMessage.parse(JSON.parse(JSON.stringify(message)))).toEqual({ ok: true, val: message });
  });

  it('アクターを指定したメッセージは、actorId を保ったまま読み戻せる', () => {
    const actorId = ActorId.orThrow(crypto.randomUUID());
    const message = PluginScheduledMessage.create({ pluginId: 'sample', taskName: 'sync', actorId, scheduledTime: 1 });

    expect(PluginScheduledMessage.parse(JSON.parse(JSON.stringify(message)))).toEqual({ ok: true, val: message });
  });

  it('type だけを見て振り分け、Fedify のメッセージや本文のない値は振り分けない', () => {
    expect(PluginScheduledMessage.isType({ type: 'iori-plugin-scheduled' })).toBe(true);
    expect(PluginScheduledMessage.isType({ type: 'outbox' })).toBe(false);
    expect(PluginScheduledMessage.isType(null)).toBe(false);
    expect(PluginScheduledMessage.isType('iori-plugin-scheduled')).toBe(false);
  });
});
