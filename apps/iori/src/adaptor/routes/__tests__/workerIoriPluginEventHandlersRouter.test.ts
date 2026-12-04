import { describe, expect, it } from 'vitest';

import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { setupReadApi } from './helper/mastodonReadHarness.ts';
import { eventHandlersPlugin, instanceScopedPlugin } from './helper/samplePlugins.ts';

const eventHandlersPath = (pluginId: string) => `/api/iori/v1/admin/plugins/${pluginId}/event-handlers`;

const setup = async () => {
  const t = setupReadApi({ pluginRegistry: PluginRegistry.build([eventHandlersPlugin, instanceScopedPlugin]) });
  const admin = await t.signIn('read write');
  const member = await t.issueUserToken('read write');
  t.seed.addLocalActor('member', member.userId);
  return { ...t, admin, memberBearer: { Authorization: `Bearer ${member.token}` } };
};

describe('GET /api/iori/v1/admin/plugins/:pluginId/event-handlers', () => {
  it('認証なしを 401、管理者ではないユーザーを 403、未登録のプラグインを 404 にする', async () => {
    const t = await setup();

    const anonymous = await t.request(eventHandlersPath('sample-events'));
    const member = await t.request(eventHandlersPath('sample-events'), { headers: t.memberBearer });
    const missing = await t.request(eventHandlersPath('missing'), { headers: t.admin.bearer });

    expect([anonymous.status, member.status, missing.status]).toEqual([401, 403, 404]);
  });

  it('カーソルの行が無いハンドラと読み飛ばしの記録を、ハンドラの一覧と記録の一覧に分けて返す', async () => {
    const t = await setup();
    t.sqlite.prepare(
      'INSERT INTO plugin_event_cursors(plugin_id, handler_name, sent_occurred_at, sent_event_id, confirmed_occurred_at, confirmed_event_id, generation, in_flight_since, consecutive_failures, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
    ).run('sample-events', 'on-like', 1_000, 'x', 1_000, 'x', 0, null, 1);
    t.sqlite.prepare(
      'INSERT INTO plugin_failures(id, plugin_id, handler_name, reason, skipped_from_occurred_at, skipped_from_event_id, skipped_to_occurred_at, skipped_to_event_id, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run('f1', 'sample-events', 'on-like', 'skippedByArchive', 1_000, 'x', 2_000, '', 3_000);

    const response = await t.request(eventHandlersPath('sample-events'), { headers: t.admin.bearer });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      handlers: [
        {
          name: 'on-post',
          events: ['post.created', 'post.updated'],
          hasCursor: false,
          confirmed: null,
          delayMs: null,
          consecutiveFailures: 0,
          inFlight: false,
          inFlightSince: null,
        },
        {
          name: 'on-like',
          events: ['like.localLikeCreated'],
          hasCursor: true,
          confirmed: { occurredAt: new Date(1_000).toISOString(), eventId: 'x' },
          delayMs: 0,
          consecutiveFailures: 1,
          inFlight: false,
          inFlightSince: null,
        },
      ],
      failures: [{
        id: 'f1',
        handlerName: 'on-like',
        reason: 'skippedByArchive',
        skippedFrom: { occurredAt: new Date(1_000).toISOString(), eventId: 'x' },
        skippedTo: { occurredAt: new Date(2_000).toISOString(), eventId: '' },
        recordedAt: new Date(3_000).toISOString(),
      }],
    });
  });
});

describe('GET /api/iori/v1/admin/plugins の hasEventHandlers', () => {
  it('events のハンドラを宣言したプラグインだけを true にする', async () => {
    const t = await setup();

    const response = await t.request('/api/iori/v1/admin/plugins', { headers: t.admin.bearer });
    const body = await response.json() as { plugins: Array<{ id: string; hasEventHandlers: boolean }> };

    expect(body.plugins.map((plugin) => [plugin.id, plugin.hasEventHandlers])).toEqual([
      ['sample-events', true],
      ['sample-instance', false],
    ]);
  });
});
