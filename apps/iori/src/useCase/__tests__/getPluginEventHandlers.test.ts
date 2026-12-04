import { afterEach, describe, expect, it } from 'vitest';

import { createMastodonSeed } from '../../adaptor/d1/__tests__/mastodonSeed.ts';
import { createPluginEventSeed } from '../../adaptor/d1/__tests__/pluginEventSeed.ts';
import { createSqliteD1Fixture } from '../../adaptor/d1/__tests__/sqliteFixture.ts';
import {
  createD1PluginEventCursorStore,
  createD1PluginEventSource,
} from '../../adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { createD1PluginFailuresResolver } from '../../adaptor/d1/pluginEventCursor/pluginFailuresResolver.ts';
import { createD1UserResolver } from '../../adaptor/d1/user/userResolver.ts';
import { eventHandlersPlugin, instanceScopedPlugin } from '../../adaptor/routes/__tests__/helper/samplePlugins.ts';
import { UserId } from '../../domain/user/userId.ts';
import { PluginRegistry } from '../../plugin/pluginRegistry.ts';
import { GetPluginEventHandlersUseCase, PLUGIN_EVENT_FAILURES_LIMIT } from '../getPluginEventHandlers.ts';
import { IsInstanceAdmin } from '../isInstanceAdmin.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const { db, sqlite } = fixture;
  const accounts = createMastodonSeed(fixture);
  const admin = accounts.addLocalActor('admin', undefined, 'admin');
  const member = accounts.addLocalActor('member');
  const seed = createPluginEventSeed(fixture);
  const addFailure = (
    id: string,
    recordedAt: number,
    handlerName = 'on-post',
    pluginId = 'sample-events',
    reason = 'skippedByArchive',
  ) =>
    sqlite.prepare(
      'INSERT INTO plugin_failures(id, plugin_id, handler_name, reason, skipped_from_occurred_at, skipped_from_event_id, skipped_to_occurred_at, skipped_to_event_id, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(id, pluginId, handlerName, reason, 100, 'a', 200, '', recordedAt);
  return {
    seed,
    addFailure,
    admin: UserId.orThrow(admin.userId),
    member: UserId.orThrow(member.userId),
    get: GetPluginEventHandlersUseCase.create({
      isInstanceAdmin: IsInstanceAdmin.create({ userResolver: createD1UserResolver(db) }),
      pluginRegistry: PluginRegistry.build([eventHandlersPlugin, instanceScopedPlugin]),
      cursorStore: createD1PluginEventCursorStore(db),
      source: createD1PluginEventSource(db),
      pluginFailuresResolver: createD1PluginFailuresResolver(db),
    }),
  };
};

describe('GetPluginEventHandlers', () => {
  it('管理者ではないユーザーを拒み、未登録のプラグインを PluginNotRegisteredError にする', async () => {
    const { admin, member, get } = setup();

    const byMember = await get.run({ actorUserId: member, pluginId: 'sample-events' });
    const missing = await get.run({ actorUserId: admin, pluginId: 'missing' });

    expect(byMember.ok ? undefined : byMember.err.type).toBe('NotInstanceAdminError');
    expect(missing.ok ? undefined : missing.err.type).toBe('PluginNotRegisteredError');
  });

  it('カーソルの行が無いハンドラは、行の有無を false にして位置と遅延を持たず、行があるハンドラと並べて宣言した順に返す', async () => {
    const { admin, seed, get } = setup();
    seed.addEvent({ eventId: 'e1', occurredAt: 5_000 });
    seed.putCursor('sample-events', 'on-like', { sent: [1_000, 'x'], confirmed: [1_000, 'x'], failures: 2 });

    const view = await get.run({ actorUserId: admin, pluginId: 'sample-events' });

    expect(view.val).toMatchObject({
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
          delayMs: 4_000,
          consecutiveFailures: 2,
          inFlight: false,
        },
      ],
    });
  });

  it('遅延は、全ドメインイベントのうち最新の発生時刻と確定位置の発生時刻の差とし、確定位置が最新より先なら 0 にする', async () => {
    const { admin, seed, get } = setup();
    seed.addEvent({ eventId: 'e1', occurredAt: 5_000 });
    seed.putCursor('sample-events', 'on-post', { sent: [9_000, 'z'], confirmed: [9_000, 'z'] });
    seed.putCursor('sample-events', 'on-like', { sent: [4_500, 'y'], confirmed: [4_500, 'y'] });

    const view = await get.run({ actorUserId: admin, pluginId: 'sample-events' });

    expect(view.val).toMatchObject({ handlers: [{ delayMs: 0 }, { delayMs: 500 }] });
  });

  it('処理中のカーソルは、処理中になった時刻を返す', async () => {
    const { admin, seed, get } = setup();
    seed.putCursor('sample-events', 'on-post', {
      sent: [2_000, 'b'],
      confirmed: [1_000, 'a'],
      inFlightSince: 3_000,
    });

    const view = await get.run({ actorUserId: admin, pluginId: 'sample-events' });

    expect(view.val).toMatchObject({
      handlers: [{ inFlight: true, inFlightSince: new Date(3_000).toISOString() }, { inFlight: false }],
    });
  });

  it('読み飛ばしの記録は、そのプラグインのものだけを、記録した時刻の新しい順に最大件数だけ返す', async () => {
    const { admin, addFailure, get } = setup();
    for (let index = 0; index < PLUGIN_EVENT_FAILURES_LIMIT + 3; index++) {
      addFailure(`f${String(index).padStart(2, '0')}`, 1_000 + index);
    }
    addFailure('other', 9_999, 'on-post', 'sample-instance');

    const view = await get.run({ actorUserId: admin, pluginId: 'sample-events' });

    const ids = view.ok ? view.val.failures.map(({ id }) => id) : [];
    expect(ids).toHaveLength(PLUGIN_EVENT_FAILURES_LIMIT);
    expect(ids[0]).toBe('f22');
    expect(ids.at(-1)).toBe('f03');
    expect(view.ok ? view.val.failures[0] : undefined).toEqual({
      id: 'f22',
      handlerName: 'on-post',
      reason: 'skippedByArchive',
      skippedFrom: { occurredAt: new Date(100).toISOString(), eventId: 'a' },
      skippedTo: { occurredAt: new Date(200).toISOString(), eventId: '' },
      recordedAt: new Date(1_022).toISOString(),
    });
  });

  it('読み飛ばしの記録は、連続失敗による読み飛ばしの理由も、アーカイブによる読み飛ばしと並べて返す', async () => {
    const { admin, addFailure, get } = setup();
    addFailure('archive', 1_000);
    addFailure('consecutive', 2_000, 'on-post', 'sample-events', 'skippedAfterConsecutiveFailures');

    const view = await get.run({ actorUserId: admin, pluginId: 'sample-events' });

    expect(view.ok ? view.val.failures.map(({ id, reason }) => [id, reason]) : []).toEqual([
      ['consecutive', 'skippedAfterConsecutiveFailures'],
      ['archive', 'skippedByArchive'],
    ]);
  });

  it('イベントのハンドラを持たないプラグインは、空の一覧を返す', async () => {
    const { admin, get } = setup();

    const view = await get.run({ actorUserId: admin, pluginId: 'sample-instance' });

    expect(view.val).toEqual({ handlers: [], failures: [] });
  });
});
