import { definePlugin, type PluginEventHandler } from '@iwasa-kosui/iori-plugin-api';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPluginEventSeed } from '../adaptor/d1/__tests__/pluginEventSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { createPluginEventEnqueuePorts } from '../runtime/pluginRuntime.ts';
import { createEnqueuePluginEventsTask, type PluginEventEnqueuePorts } from './pluginEventTasks.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
  vi.restoreAllMocks();
});

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const SECOND = 1000;
const MINUTE = 60 * SECOND;

const handlerOf = (name = 'on-post'): PluginEventHandler => ({
  name,
  events: ['post.created'],
  handle: async () => undefined,
});

const pluginOf = (id: string, handlers: readonly PluginEventHandler[] = [handlerOf()]) =>
  definePlugin({ id, apiVersion: '^0.1.0', scope: 'instance', extensions: { events: handlers } });

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createPluginEventSeed(fixture);
  const insertInstallation = (pluginId: string, columns: Readonly<{ enabled?: boolean; suspendedUntil?: number }>) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, suspended_until) VALUES (?, ?, 0, ?)',
    ).run(pluginId, columns.enabled === false ? 0 : 1, columns.suspendedUntil ?? null);
  return { fixture, seed, insertInstallation };
};

const run = async (
  registry: PluginRegistry,
  s: ReturnType<typeof setup>,
  options: Readonly<{ now?: number; sendBatch?: ReturnType<typeof vi.fn> }> = {},
) => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const sendBatch = options.sendBatch ?? vi.fn(async () => undefined);
  const createPorts = vi.fn((): PluginEventEnqueuePorts => createPluginEventEnqueuePorts(s.fixture.db));
  await createEnqueuePluginEventsTask(registry, createPorts, () => options.now ?? NOW).run({
    env: { FEDIFY_QUEUE: { sendBatch } } as never,
    scheduledTime: new Date(options.now ?? NOW),
    waitUntil: () => undefined,
  });
  const messages = sendBatch.mock.calls.flatMap(([batch]) =>
    [...(batch as Iterable<{ body: Record<string, unknown> }>)].map(({ body }) => body)
  );
  return { messages, createPorts };
};

describe('プラグインの events を配送するタスク', () => {
  it('events のハンドラが1つも登録されていないとき、D1 を読まず、ポートも作らない', async () => {
    const s = setup();
    const registry = PluginRegistry.build([
      definePlugin({ id: 'alpha', apiVersion: '^0.1.0', scope: 'instance', extensions: {} }),
    ]);

    const { messages, createPorts } = await run(registry, s);

    expect(createPorts).not.toHaveBeenCalled();
    expect(s.fixture.queries).toEqual([]);
    expect(messages).toEqual([]);
  });

  it('導入したとき、カーソルを現在の最新のイベントの位置に作り、既存のイベントを届けない。その後のイベントは届ける', async () => {
    const s = setup();
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 5 * MINUTE });
    s.seed.addEvent({ eventId: 'e2', occurredAt: NOW - 90 * SECOND });
    const registry = PluginRegistry.build([pluginOf('alpha')]);

    const first = await run(registry, s);
    s.seed.addEvent({ eventId: 'e3', occurredAt: NOW + 10 * SECOND });
    const second = await run(registry, s, { now: NOW + 71 * SECOND });

    expect(first.messages).toEqual([]);
    expect(second.messages).toMatchObject([{ pluginId: 'alpha', handlerName: 'on-post', eventIds: ['e3'] }]);
    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_occurred_at: NOW - 90 * SECOND,
      confirmed_event_id: 'e2',
    });
  });

  it('イベントが1件も無い状態で導入したとき、現在時刻より前のイベントを届けず、あとから起きたイベントは届ける', async () => {
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('alpha')]);

    await run(registry, s);
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW + 5 * SECOND });
    const { messages } = await run(registry, s, { now: NOW + 66 * SECOND });

    expect(messages).toMatchObject([{ eventIds: ['e1'] }]);
  });

  it('他のサーバーの人のリポストの名前を購読するハンドラには、ドメインイベントの名前 repost.repostCreated のイベントを届ける', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    s.seed.addEvent({ eventId: 'repost', eventName: 'repost.repostCreated', occurredAt: NOW - 5 * MINUTE });
    s.seed.addEvent({ eventId: 'post', occurredAt: NOW - 4 * MINUTE });
    const remoteRepost = definePlugin({
      id: 'alpha',
      apiVersion: '^0.1.0',
      scope: 'actor',
      extensions: {
        events: [{ name: 'on-post', events: ['repost.receivedRepostCreated'], handle: async () => undefined }],
      },
    });

    const { messages } = await run(PluginRegistry.build([remoteRepost]), s);

    expect(messages).toMatchObject([{ pluginId: 'alpha', handlerName: 'on-post', eventIds: ['repost'] }]);
  });

  it('受け取ったいいねの名前を購読するハンドラには、ドメインイベントの名前 like.remoteLikeCreated と like.localLikeCreated のイベントを届ける', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    s.seed.addEvent({ eventId: 'remote', eventName: 'like.remoteLikeCreated', occurredAt: NOW - 6 * MINUTE });
    s.seed.addEvent({ eventId: 'local', eventName: 'like.localLikeCreated', occurredAt: NOW - 5 * MINUTE });
    s.seed.addEvent({ eventId: 'post', occurredAt: NOW - 4 * MINUTE });
    const receivedLike = definePlugin({
      id: 'alpha',
      apiVersion: '^0.1.0',
      scope: 'actor',
      extensions: {
        events: [{ name: 'on-post', events: ['like.receivedLikeCreated'], handle: async () => undefined }],
      },
    });

    const { messages } = await run(PluginRegistry.build([receivedLike]), s);

    expect(messages).toMatchObject([{ pluginId: 'alpha', handlerName: 'on-post', eventIds: ['remote', 'local'] }]);
  });

  it('読み取りが0件のとき、送信済みの位置と確定位置を、読み終えた境界まで進め、世代番号は増やさない', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''], generation: 3 });

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toEqual([]);
    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({
      sent_occurred_at: NOW - MINUTE,
      sent_event_id: '',
      confirmed_occurred_at: NOW - MINUTE,
      confirmed_event_id: '',
      generation: 3,
      in_flight_since: null,
    });
  });

  it('0件で進めた位置と同じ occurredAt のイベントは、次の回に届ける', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    const registry = PluginRegistry.build([pluginOf('alpha')]);

    await run(registry, s);
    s.seed.addEvent({ eventId: 'boundary', occurredAt: NOW - MINUTE });
    const next = await run(registry, s, { now: NOW + SECOND });

    expect(next.messages).toMatchObject([{ eventIds: ['boundary'] }]);
  });

  it('読み取りが0件でも、確定位置が読み終えた境界より先にあるときは、位置を戻さない', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [NOW, ''], confirmed: [NOW, ''] });

    await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({ confirmed_occurred_at: NOW, sent_occurred_at: NOW });
  });

  it('発生から 60 秒に満たないイベントを送らない', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    s.seed.addEvent({ eventId: 'young', occurredAt: NOW - 59 * SECOND });
    s.seed.addEvent({ eventId: 'old', occurredAt: NOW - 61 * SECOND });

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toMatchObject([{ eventIds: ['old'] }]);
  });

  it('購読していないイベント名のイベントを送らない', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    s.seed.addEvent({ eventId: 'other', eventName: 'post.deleted', occurredAt: NOW - 2 * MINUTE });

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toEqual([]);
  });

  it('100 件までを (occurredAt, eventId) の順に1通で送り、送信済みの位置だけを進める', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    const ids = Array.from({ length: 150 }, (_, index) => `e${String(index).padStart(3, '0')}`);
    for (const eventId of [...ids].reverse()) {
      s.seed.addEvent({ eventId, occurredAt: NOW - 10 * MINUTE + Math.floor(Number(eventId.slice(1)) / 2) });
    }

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toHaveLength(1);
    expect(messages[0]!['eventIds']).toEqual(ids.slice(0, 100));
    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({
      sent_event_id: 'e099',
      confirmed_event_id: '',
      in_flight_since: NOW,
    });
  });

  it('送るたびに世代番号を1増やし、メッセージにその番号を書く', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''], generation: 4 });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 2 * MINUTE });

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toMatchObject([{ generation: 5 }]);
    expect(s.seed.cursor('alpha', 'on-post')?.generation).toBe(5);
  });

  it('処理中のメッセージが 10 分以内なら、新しいイベントがあっても何も送らず、カーソルを変えない', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', {
      sent: [NOW - 3 * MINUTE, 'e1'],
      confirmed: [0, ''],
      generation: 2,
      inFlightSince: NOW - 10 * MINUTE,
    });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 3 * MINUTE });
    s.seed.addEvent({ eventId: 'e2', occurredAt: NOW - 2 * MINUTE });
    const before = s.seed.cursor('alpha', 'on-post');

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toEqual([]);
    expect(s.seed.cursor('alpha', 'on-post')).toEqual(before);
  });

  it('処理中のメッセージが 10 分を過ぎたら、送信済みの位置を確定位置に戻し、世代番号を増やして確定位置から送り直す', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', {
      sent: [NOW - 2 * MINUTE, 'e2'],
      confirmed: [NOW - 3 * MINUTE, 'e1'],
      generation: 2,
      inFlightSince: NOW - 10 * MINUTE - 1,
    });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 3 * MINUTE });
    s.seed.addEvent({ eventId: 'e2', occurredAt: NOW - 2 * MINUTE });

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toMatchObject([{ eventIds: ['e2'], generation: 4 }]);
    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({
      generation: 4,
      sent_event_id: 'e2',
      confirmed_event_id: 'e1',
      in_flight_since: NOW,
    });
  });

  it('10 分を過ぎて巻き戻したとき、送るイベントが無ければ、処理中を解いて送らない', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', {
      sent: [NOW - 2 * MINUTE, 'e2'],
      confirmed: [NOW - 2 * MINUTE, 'e2'],
      generation: 2,
      inFlightSince: NOW - 11 * MINUTE,
    });

    const { messages } = await run(PluginRegistry.build([pluginOf('alpha')]), s);

    expect(messages).toEqual([]);
    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({ in_flight_since: null, generation: 3 });
  });

  it('1つのハンドラが処理中でも、同じプラグインのほかのハンドラには送る', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'slow', {
      sent: [NOW - 2 * MINUTE, 'e1'],
      confirmed: [0, ''],
      inFlightSince: NOW - MINUTE,
    });
    s.seed.putCursor('alpha', 'fast', { sent: [0, ''], confirmed: [0, ''] });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 2 * MINUTE });

    const { messages } = await run(
      PluginRegistry.build([pluginOf('alpha', [handlerOf('slow'), handlerOf('fast')])]),
      s,
    );

    expect(messages).toMatchObject([{ handlerName: 'fast', eventIds: ['e1'] }]);
  });

  it('無効にしたプラグインには送らず、カーソルの行を消す。行が無ければ何も書かない', async () => {
    const s = setup();
    s.insertInstallation('disabled', { enabled: false });
    s.insertInstallation('never-seen', { enabled: false });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 2 * MINUTE });
    s.seed.putCursor('disabled', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    const registry = PluginRegistry.build([pluginOf('disabled'), pluginOf('never-seen')]);

    const { messages } = await run(registry, s);

    expect(messages).toEqual([]);
    expect(s.seed.cursor('disabled', 'on-post')).toBeUndefined();
    expect(s.seed.cursor('never-seen', 'on-post')).toBeUndefined();
    expect(s.fixture.queries.filter(({ sql }) => /^delete from "plugin_event_cursors"/i.test(sql))).toHaveLength(1);
  });

  it('停止中のプラグインには送らず、カーソルを残し、停止が解けたら確定位置から再開する', async () => {
    const s = setup();
    s.insertInstallation('suspended', { suspendedUntil: NOW + MINUTE });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 2 * MINUTE });
    s.seed.putCursor('suspended', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    const registry = PluginRegistry.build([pluginOf('suspended')]);

    const whileSuspended = await run(registry, s);
    const before = s.seed.cursor('suspended', 'on-post');
    const resumed = await run(registry, s, { now: NOW + 2 * MINUTE });

    expect(whileSuspended.messages).toEqual([]);
    expect(before).toMatchObject({ confirmed_event_id: '', in_flight_since: null });
    expect(resumed.messages).toMatchObject([{ eventIds: ['e1'] }]);
  });

  it('無効にしている間のイベントは、再び有効にしても届けず、有効にした時点の最新の位置から始める', async () => {
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('alpha')]);
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    s.insertInstallation('alpha', { enabled: false });
    s.seed.addEvent({ eventId: 'while-disabled', occurredAt: NOW - 5 * MINUTE });

    await run(registry, s);
    s.fixture.sqlite.prepare('UPDATE plugin_installations SET enabled = 1 WHERE plugin_id = ?').run('alpha');
    const reenabled = await run(registry, s, { now: NOW + MINUTE });
    s.seed.addEvent({ eventId: 'after', occurredAt: NOW + 2 * MINUTE });
    const later = await run(registry, s, { now: NOW + 4 * MINUTE });

    expect(reenabled.messages).toEqual([]);
    expect(s.seed.cursor('alpha', 'on-post')).toMatchObject({ confirmed_event_id: 'while-disabled' });
    expect(later.messages).toMatchObject([{ eventIds: ['after'] }]);
  });

  it('Queue に送れなかったとき、送信済みの位置を確定位置に戻し、次の回に送り直す', async () => {
    const s = setup();
    s.seed.putCursor('alpha', 'on-post', { sent: [0, ''], confirmed: [0, ''] });
    s.seed.addEvent({ eventId: 'e1', occurredAt: NOW - 2 * MINUTE });
    const registry = PluginRegistry.build([pluginOf('alpha')]);

    await run(registry, s, { sendBatch: vi.fn(async () => Promise.reject(new Error('queue down'))) });
    const afterFailure = s.seed.cursor('alpha', 'on-post');
    const retried = await run(registry, s, { now: NOW + MINUTE });

    expect(afterFailure).toMatchObject({ sent_event_id: '', in_flight_since: null });
    expect(retried.messages).toMatchObject([{ eventIds: ['e1'] }]);
  });
});
