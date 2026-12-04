import type { D1Database } from '@cloudflare/workers-types';
import {
  definePlugin,
  type PluginEvent,
  type PluginEventContext,
  type PluginEventName,
} from '@iwasa-kosui/iori-plugin-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import z from 'zod/v4';

import { createMastodonSeed, SEED_ORIGIN } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createPluginEventSeed } from '../adaptor/d1/__tests__/pluginEventSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1ActorResolverByUri } from '../adaptor/d1/actor/actorResolverByUri.ts';
import { createD1BlockResolver } from '../adaptor/d1/block/blockResolver.ts';
import {
  createD1PluginEventCursorStore,
  createD1PluginEventSource,
} from '../adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { createD1PostsWithAuthorResolverByPostIds } from '../adaptor/d1/post/postWithAuthorBatch.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { createPluginScheduledProcessPorts } from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { createPluginContextFactory } from './pluginContext.ts';
import { PluginEventMessage } from './pluginEventMessage.ts';
import {
  type PluginEventDeps,
  type PluginEventProcessPorts,
  processPluginEventMessages,
} from './pluginEventProcessor.ts';
import { PluginRegistry } from './pluginRegistry.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
  vi.restoreAllMocks();
});

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const MINUTE = 60 * 1000;
const FOLLOW_FLOOR = Date.UTC(2026, 11, 4, 17, 23, 49);
const FOLLOW_AT = FOLLOW_FLOOR + MINUTE;
const env = { ORIGIN: SEED_ORIGIN } as IoriWorkerEnv;

type Handle = (event: PluginEvent, ctx: PluginEventContext) => Promise<void>;

const pluginOf = (
  id: string,
  handle: Handle,
  scope: 'actor' | 'instance' = 'instance',
  events: readonly PluginEventName[] = ['post.created'],
) =>
  definePlugin({
    id,
    apiVersion: '^0.1.0',
    scope,
    extensions: { events: [{ name: 'on-post', events, handle }] },
  });

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const events = createPluginEventSeed(fixture);
  const author = seed.addLocalActor('alice');
  const other = seed.addLocalActor('bob');
  let counter = 0;
  let failureCount = 0;
  const addPostEvent = (
    postAuthor: typeof author,
    options: Readonly<
      {
        visibility?: string;
        deletedAt?: number;
        occurredAt?: number;
        eventName?: 'post.created' | 'post.updated';
        participantActorUris?: readonly string[];
      }
    > = {},
  ) => {
    counter += 1;
    const post = seed.addLocalPost(postAuthor, NOW - 20 * MINUTE + counter, {
      visibility: options.visibility ?? 'public',
      deletedAt: options.deletedAt ?? null,
    });
    const eventId = `e${counter}`;
    events.addEvent({
      eventId,
      aggregateId: post.postId,
      eventName: options.eventName,
      eventPayload: options.participantActorUris === undefined
        ? undefined
        : JSON.stringify({ participantActorUris: options.participantActorUris }),
      occurredAt: options.occurredAt ?? NOW - 10 * MINUTE + counter,
    });
    return { eventId, postId: post.postId };
  };
  const addDeletedEvent = (
    payload: Readonly<Record<string, unknown>>,
    options: Readonly<{ postId?: string; raw?: string }> = {},
  ) => {
    counter += 1;
    const postId = options.postId ?? `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    const eventId = `d${counter}`;
    events.addEvent({
      eventId,
      aggregateId: postId,
      eventName: 'post.deleted',
      eventPayload: options.raw ?? JSON.stringify({ postId, deletedAt: NOW - 10 * MINUTE, ...payload }),
      occurredAt: NOW - 10 * MINUTE + counter,
    });
    return { eventId, postId };
  };
  const addReactionEvent = (
    name: 'like.localLikeCreated' | 'like.remoteLikeCreated' | 'repost.repostCreated',
    payload: Readonly<Record<string, unknown>>,
    options: Readonly<{ raw?: string }> = {},
  ) => {
    counter += 1;
    const eventId = `r${counter}`;
    const idKey = name === 'repost.repostCreated' ? 'repostId' : 'likeId';
    const reactionId = `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    const defaults = {
      'like.localLikeCreated': { type: 'local', likeId: reactionId },
      'like.remoteLikeCreated': {
        type: 'remote',
        likeId: reactionId,
        likeActivityUri: `https://remote.example/likes/${reactionId}`,
      },
      'repost.repostCreated': { repostId: reactionId, announceActivityUri: null },
    }[name];
    events.addEvent({
      eventId,
      aggregateId: JSON.stringify({ [idKey]: reactionId }),
      eventName: name,
      eventPayload: options.raw ?? JSON.stringify({ ...defaults, ...payload }),
      occurredAt: NOW - 10 * MINUTE + counter,
    });
    return { eventId };
  };
  const addUndoEvent = (
    name: 'like.localLikeDeleted' | 'like.remoteLikeDeleted' | 'repost.repostDeleted',
    payload: Readonly<Record<string, unknown>>,
    options: Readonly<{ raw?: string }> = {},
  ) => {
    counter += 1;
    const eventId = `u${counter}`;
    const idKey = name === 'repost.repostDeleted' ? 'repostId' : 'likeId';
    const reactionId = `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    events.addEvent({
      eventId,
      aggregateId: JSON.stringify({ [idKey]: reactionId }),
      eventName: name,
      eventPayload: options.raw ?? JSON.stringify({
        [idKey]: reactionId,
        ...(name === 'like.remoteLikeDeleted' && { likeActivityUri: `https://remote.example/likes/${reactionId}` }),
        ...payload,
      }),
      occurredAt: NOW - 10 * MINUTE + counter,
    });
    return { eventId };
  };
  const addFollowEvent = (
    name:
      | 'follow.followRequested'
      | 'follow.followAccepted'
      | 'follow.followRejected'
      | 'follow.undoFollowingProcessed'
      | 'follow.followRemovedByBlock',
    payload: Readonly<{ followerId: string; followingId: string }>,
    options: Readonly<{ occurredAt?: number }> = {},
  ) => {
    counter += 1;
    const eventId = `f${counter}`;
    events.addEvent({
      eventId,
      aggregateId: JSON.stringify(payload),
      eventName: name,
      eventPayload: JSON.stringify(payload),
      occurredAt: options.occurredAt ?? FOLLOW_AT + counter,
    });
    return { eventId };
  };
  const startCursor = (pluginId: string, columns: { generation?: number; failures?: number } = {}) =>
    events.putCursor(pluginId, 'on-post', {
      sent: [NOW, 'zzz'],
      confirmed: [0, ''],
      generation: columns.generation ?? 1,
      inFlightSince: NOW - MINUTE,
      failures: columns.failures,
    });
  const enableForActor = (pluginId: string, actorId: string, enabled = true) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, updated_at) VALUES (?, ?, ?, 0)',
    ).run(pluginId, actorId, enabled ? 1 : 0);
  const installation = (pluginId: string) =>
    fixture.sqlite.prepare('SELECT enabled, consecutive_failures FROM plugin_installations WHERE plugin_id = ?')
      .get(pluginId) as { enabled: number; consecutive_failures: number } | undefined;
  return {
    fixture,
    seed,
    events,
    author,
    other,
    addPostEvent,
    addDeletedEvent,
    addReactionEvent,
    addUndoEvent,
    addFollowEvent,
    startCursor,
    generateId: () => `failure-${(failureCount += 1)}`,
    enableForActor,
    installation,
  };
};

const messageOf = (pluginId: string, eventIds: readonly string[], generation = 1) =>
  PluginEventMessage.create({ pluginId, handlerName: 'on-post', generation, eventIds });

const process = async (
  s: ReturnType<typeof setup>,
  registry: PluginRegistry,
  bodies: readonly unknown[],
  overrides: Partial<PluginEventDeps> = {},
) => {
  const acks = bodies.map(() => vi.fn());
  const logs = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };
  await processPluginEventMessages(
    env,
    bodies.map((body, index) => ({ body, ack: acks[index]! })),
    {
      registry,
      createPorts: () => createPluginScheduledProcessPorts(s.fixture.db, env),
      createEventPorts: () => ({
        cursorStore: createD1PluginEventCursorStore(s.fixture.db),
        source: createD1PluginEventSource(s.fixture.db),
        postsResolver: createD1PostsWithAuthorResolverByPostIds(s.fixture.db),
        blockResolver: createD1BlockResolver(s.fixture.db),
        actorResolverByUri: createD1ActorResolverByUri(s.fixture.db),
      }),
      createContext: () =>
        createPluginContextFactory({
          fetcher: createSafeFetcher({ origin: SEED_ORIGIN, fetch: async () => new Response('ok') }),
          origin: SEED_ORIGIN,
          db: {} as unknown as D1Database,
        }),
      createLogger: () => logs,
      now: () => NOW,
      generateId: s.generateId,
      timeoutMs: 30_000,
      ...overrides,
    },
  );
  return { acks };
};

const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  return vi.spyOn(console, 'error').mockImplementation(() => undefined);
};

const realEventPorts = (s: ReturnType<typeof setup>): PluginEventProcessPorts => ({
  cursorStore: createD1PluginEventCursorStore(s.fixture.db),
  source: createD1PluginEventSource(s.fixture.db),
  postsResolver: createD1PostsWithAuthorResolverByPostIds(s.fixture.db),
  blockResolver: createD1BlockResolver(s.fixture.db),
  actorResolverByUri: createD1ActorResolverByUri(s.fixture.db),
});

const throwingContext: PluginEventDeps['createContext'] = () => () => {
  throw new Error('context boom');
};

const calledWith = (handle: ReturnType<typeof vi.fn<Handle>>) => handle.mock.calls.map(([event]) => event.id);

describe('プラグインの events を処理するコンシューマー', () => {
  it('イベントを順にハンドラへ渡し、1件ごとに確定位置を進め、処理を終えたら送信済みの位置を合わせて処理中を解き、ack する', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.other);
    const handle = vi.fn<Handle>(async () => undefined);

    const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([first.eventId, second.eventId]);
    const [event, ctx] = handle.mock.calls[0]!;
    expect(event).toMatchObject({
      id: first.eventId,
      name: 'post.created',
      occurredAt: new Date(NOW - 10 * MINUTE + 1).toISOString(),
      post: {
        id: first.postId,
        author: { actorId: s.author.actorId, username: 'alice', uri: 'https://iori.test/users/alice', acct: 'alice' },
        visibility: 'public',
      },
    });
    expect(ctx.actor).toBeUndefined();
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: second.eventId,
      sent_event_id: second.eventId,
      in_flight_since: null,
      consecutive_failures: 0,
    });
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('世代番号がカーソルと違うメッセージは、何もせず ack し、カーソルに触れない', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha', { generation: 5 });
    const posted = s.addPostEvent(s.author);
    const handle = vi.fn<Handle>(async () => undefined);
    const before = s.events.cursor('alpha', 'on-post');

    const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [posted.eventId], 4),
    ]);

    expect(handle).not.toHaveBeenCalled();
    expect(s.events.cursor('alpha', 'on-post')).toEqual(before);
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('同じ世代番号のメッセージが処理を終えた後にもう一度届いても、ハンドラを呼ばず、確定位置を後ろに戻さない', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.other);
    const handle = vi.fn<Handle>(async () => undefined);
    const registry = PluginRegistry.build([pluginOf('alpha', handle)]);
    const message = messageOf('alpha', [first.eventId, second.eventId]);

    await process(s, registry, [message]);
    const afterFirst = s.events.cursor('alpha', 'on-post');
    const { acks } = await process(s, registry, [message]);

    expect(calledWith(handle)).toEqual([first.eventId, second.eventId]);
    expect(s.events.cursor('alpha', 'on-post')).toEqual(afterFirst);
    expect(afterFirst).toMatchObject({ confirmed_event_id: second.eventId, in_flight_since: null });
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('確定位置まで進んで打ち切られた処理と同じ世代番号のメッセージが届いたら、確定位置より後のイベントだけをハンドラに渡す', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author, { occurredAt: NOW - 10 * MINUTE });
    const second = s.addPostEvent(s.other, { occurredAt: NOW - 10 * MINUTE });
    const third = s.addPostEvent(s.author);
    s.fixture.sqlite.prepare(
      'UPDATE plugin_event_cursors SET confirmed_occurred_at = ?, confirmed_event_id = ? WHERE plugin_id = ?',
    ).run(NOW - 10 * MINUTE, first.eventId, 'alpha');
    const handle = vi.fn<Handle>(async () => undefined);

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId, third.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([second.eventId, third.eventId]);
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: third.eventId,
      sent_event_id: third.eventId,
      in_flight_since: null,
    });
  });

  it('同じ世代番号の別の consumer が先に確定位置を進めていたら、処理をやめ、処理中の印と送信済みの位置を残す', async () => {
    quiet();
    const s = setup();
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.other);
    const thirdAt = NOW - 9 * MINUTE;
    const third = s.addPostEvent(s.author, { occurredAt: thirdAt });
    s.events.putCursor('alpha', 'on-post', {
      sent: [thirdAt, third.eventId],
      confirmed: [0, ''],
      generation: 1,
      inFlightSince: NOW - MINUTE,
    });
    const handle = vi.fn<Handle>(async (event) => {
      if (event.id !== first.eventId) return;
      s.fixture.sqlite.prepare(
        'UPDATE plugin_event_cursors SET confirmed_occurred_at = ?, confirmed_event_id = ? WHERE plugin_id = ?',
      ).run(NOW - 10 * MINUTE + 2, second.eventId, 'alpha');
    });

    const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId, third.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([first.eventId]);
    const cursor = s.events.cursor('alpha', 'on-post');
    expect(cursor).toMatchObject({ confirmed_event_id: second.eventId, sent_event_id: third.eventId });
    expect(cursor?.in_flight_since).not.toBeNull();
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('失敗したイベントで止まり、確定位置を進めず、連続失敗回数を1増やし、残りのイベントを処理しない', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.author);
    const third = s.addPostEvent(s.author);
    const handle = vi.fn<Handle>(async (event) => {
      if (event.id === second.eventId) throw new Error('boom');
    });

    const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId, third.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([first.eventId, second.eventId]);
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: first.eventId,
      sent_event_id: first.eventId,
      in_flight_since: null,
      consecutive_failures: 1,
    });
    expect(s.installation('alpha')?.consecutive_failures).toBe(1);
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('同じイベントの失敗が 4 回目までは飛ばさず、5 回目で飛ばして確定位置を進め、連続失敗回数を 0 に戻す', async () => {
    const error = quiet();
    const s = setup();
    s.startCursor('alpha', { failures: 3 });
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.author);
    const handle = vi.fn<Handle>(async (event) => {
      if (event.id === first.eventId) throw new Error('boom');
    });
    const registry = PluginRegistry.build([pluginOf('alpha', handle)]);

    await process(s, registry, [messageOf('alpha', [first.eventId, second.eventId])]);
    const fourth = s.events.cursor('alpha', 'on-post');
    s.fixture.sqlite.prepare(
      'UPDATE plugin_event_cursors SET in_flight_since = ?, generation = 2 WHERE plugin_id = ?',
    ).run(NOW, 'alpha');
    await process(s, registry, [messageOf('alpha', [first.eventId, second.eventId], 2)]);

    expect(fourth).toMatchObject({ confirmed_event_id: '', consecutive_failures: 4 });
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: first.eventId,
      consecutive_failures: 0,
    });
    expect(calledWith(handle)).toEqual([first.eventId, first.eventId]);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('gave up'),
      expect.objectContaining({ eventId: first.eventId, failures: 5 }),
    );
    expect(s.fixture.sqlite.prepare('SELECT * FROM plugin_failures').all()).toEqual([{
      id: expect.any(String),
      plugin_id: 'alpha',
      handler_name: 'on-post',
      reason: 'skippedAfterConsecutiveFailures',
      skipped_from_occurred_at: 0,
      skipped_from_event_id: '',
      skipped_to_occurred_at: NOW - 10 * MINUTE + 1,
      skipped_to_event_id: first.eventId,
      recorded_at: NOW,
    }]);
  });

  it('再配送されたメッセージに確定位置以前のイベントが含まれても、そのイベントをハンドラに渡さず、連続失敗回数を積み上げず、飛ばした失敗を記録しない', async () => {
    const error = quiet();
    const s = setup();
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.author);
    const third = s.addPostEvent(s.author);
    s.events.putCursor('alpha', 'on-post', {
      sent: [NOW - 10 * MINUTE + 2, second.eventId],
      confirmed: [NOW - 10 * MINUTE + 2, second.eventId],
      generation: 1,
      inFlightSince: NOW - MINUTE,
      failures: 4,
    });
    const handle = vi.fn<Handle>(async (event) => {
      if (event.id === first.eventId) throw new Error('boom');
    });

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId, third.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([third.eventId]);
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: third.eventId,
      consecutive_failures: 0,
      in_flight_since: null,
    });
    expect(s.fixture.sqlite.prepare('SELECT * FROM plugin_failures').all()).toEqual([]);
    expect(error).not.toHaveBeenCalledWith(expect.stringContaining('gave up'), expect.anything());
  });

  it('成功したら、連続失敗回数を 0 に戻す', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha', { failures: 3 });
    const posted = s.addPostEvent(s.author);

    await process(s, PluginRegistry.build([pluginOf('alpha', async () => undefined)]), [
      messageOf('alpha', [posted.eventId]),
    ]);

    expect(s.events.cursor('alpha', 'on-post')?.consecutive_failures).toBe(0);
  });

  it('scope が instance のプラグインには、公開と未収載の投稿だけを、アクターなしで1回ずつ渡し、それ以外は届けずに確定位置を進める', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const posted = ['private', 'public', 'direct', 'unlisted'].map((visibility) =>
      s.addPostEvent(s.author, { visibility })
    );
    const handle = vi.fn<Handle>(async () => undefined);

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', posted.map(({ eventId }) => eventId)),
    ]);

    expect(handle.mock.calls.map(([event]) => event.name === 'post.created' && event.post.visibility)).toEqual([
      'public',
      'unlisted',
    ]);
    expect(handle.mock.calls.every(([, ctx]) => ctx.actor === undefined)).toBe(true);
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(posted[3]!.eventId);
  });

  it('scope が actor のプラグインには、投稿者がそのプラグインを有効にしているときだけ、投稿者のアクターの ctx で1回渡す', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    s.enableForActor('alpha', s.author.actorId);
    s.enableForActor('alpha', s.other.actorId, false);
    const mine = s.addPostEvent(s.author, { visibility: 'private' });
    const theirs = s.addPostEvent(s.other);
    const handle = vi.fn<Handle>(async () => undefined);

    await process(s, PluginRegistry.build([pluginOf('alpha', handle, 'actor')]), [
      messageOf('alpha', [mine.eventId, theirs.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([mine.eventId]);
    expect(handle.mock.calls[0]![1].actor).toEqual({ id: s.author.actorId, username: 'alice' });
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(theirs.eventId);
  });

  it('消えた投稿と、投稿が存在しないイベントは、届けずに確定位置を進める', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const deleted = s.addPostEvent(s.author, { deletedAt: NOW - 5 * MINUTE });
    const kept = s.addPostEvent(s.author);
    s.events.addEvent({ eventId: 'e-orphan', aggregateId: '00000000-0000-4000-8000-ffffffffffff', occurredAt: NOW });
    const handle = vi.fn<Handle>(async () => undefined);

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [deleted.eventId, kept.eventId, 'e-orphan']),
    ]);

    expect(calledWith(handle)).toEqual([kept.eventId]);
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe('e-orphan');
  });

  it('post.updated は、投稿を引いて post.created と同じ形で届け、投稿が消えていれば届けずに確定位置を進める', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const updated = s.addPostEvent(s.author, { eventName: 'post.updated' });
    const gone = s.addPostEvent(s.author, { eventName: 'post.updated', deletedAt: NOW - 5 * MINUTE });
    const handle = vi.fn<Handle>(async () => undefined);

    await process(s, PluginRegistry.build([pluginOf('alpha', handle, 'instance', ['post.updated'])]), [
      messageOf('alpha', [updated.eventId, gone.eventId]),
    ]);

    expect(calledWith(handle)).toEqual([updated.eventId]);
    expect(handle.mock.calls[0]![0]).toMatchObject({
      name: 'post.updated',
      post: { id: updated.postId, author: { username: 'alice' } },
    });
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(gone.eventId);
  });

  it('購読していないイベントの名前は、届けずに確定位置を進める', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const updated = s.addPostEvent(s.author, { eventName: 'post.updated' });
    const handle = vi.fn<Handle>(async () => undefined);

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [messageOf('alpha', [updated.eventId])]);

    expect(handle).not.toHaveBeenCalled();
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(updated.eventId);
  });

  describe('post.deleted', () => {
    const subscribe = (handle: Handle, scope: 'actor' | 'instance' = 'instance') =>
      PluginRegistry.build([pluginOf('alpha', handle, scope, ['post.deleted'])]);

    it('投稿を引かず、payload の投稿 ID、投稿者、公開範囲だけを渡し、内部の項目を渡さない', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const deleted = s.addDeletedEvent({
        type: 'local',
        actorId: s.author.actorId,
        visibility: 'public',
        userId: 'internal-user',
        sourceText: 'secret draft',
      });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [deleted.eventId])]);

      expect(handle).toHaveBeenCalledOnce();
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toEqual({
        id: deleted.eventId,
        name: 'post.deleted',
        occurredAt: new Date(NOW - 10 * MINUTE + 1).toISOString(),
        postId: deleted.postId,
        actorId: s.author.actorId,
        visibility: 'public',
      });
      expect(ctx.actor).toBeUndefined();
    });

    it('足した項目が無い古い行、壊れた payload、リモートの投稿の削除は、届けずに確定位置を進める', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const old = s.addDeletedEvent({});
      const broken = s.addDeletedEvent({}, { raw: '{' });
      const remote = s.addDeletedEvent({ type: 'remote', actorId: s.author.actorId, visibility: 'public' });
      const local = s.addDeletedEvent({ type: 'local', actorId: s.author.actorId, visibility: 'unlisted' });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [old.eventId, broken.eventId, remote.eventId, local.eventId]),
      ]);

      expect(calledWith(handle)).toEqual([local.eventId]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(local.eventId);
    });

    it('scope が instance のプラグインには、公開と未収載の削除だけを届ける', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const deleted = ['private', 'public', 'direct', 'unlisted', null].map((visibility) =>
        s.addDeletedEvent({ type: 'local', actorId: s.author.actorId, visibility })
      );
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', deleted.map(({ eventId }) => eventId))]);

      expect(calledWith(handle)).toEqual([deleted[1]!.eventId, deleted[3]!.eventId]);
    });

    it('scope が actor のプラグインには、投稿者が有効にしているときだけ、投稿者のアクターの ctx で届ける', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const mine = s.addDeletedEvent({ type: 'local', actorId: s.author.actorId, visibility: 'direct' });
      const theirs = s.addDeletedEvent({ type: 'local', actorId: s.other.actorId, visibility: 'public' });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle, 'actor'), [messageOf('alpha', [mine.eventId, theirs.eventId])]);

      expect(calledWith(handle)).toEqual([mine.eventId]);
      expect(handle.mock.calls[0]![1].actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(theirs.eventId);
    });
  });

  describe.each(
    [
      ['like.localLikeCreated', 'いいね'],
      ['repost.repostCreated', 'リポスト'],
    ] as const,
  )('%s', (name, label) => {
    const subscribe = (handle: Handle, scope: 'actor' | 'instance' = 'actor') =>
      PluginRegistry.build([pluginOf('alpha', handle, scope, [name])]);

    it(`ローカルのアクターの${label}を、本人がそのプラグインを有効にしているときだけ、本人の ctx で、対象の投稿だけを渡して届け、内部の項目を渡さない`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const target = s.addPostEvent(s.other);
      const mine = s.addReactionEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const theirs = s.addReactionEvent(name, { actorId: s.other.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [mine.eventId, theirs.eventId])]);

      expect(calledWith(handle)).toEqual([mine.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toMatchObject({
        id: mine.eventId,
        name,
        occurredAt: expect.any(String),
        post: { id: target.postId, author: { actorId: s.other.actorId, username: 'bob' } },
      });
      expect(Object.keys(event).sort()).toEqual(['id', 'name', 'occurredAt', 'post']);
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(theirs.eventId);
    });

    it(`scope が instance のプラグインには、${label}を届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const target = s.addPostEvent(s.other);
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle, 'instance'), [messageOf('alpha', [reaction.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reaction.eventId);
    });

    it(`リモートのアクターの${label}と、壊れた payload と、投稿が消えている${label}は、届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const remote = s.seed.addRemoteActor('carol');
      s.enableForActor('alpha', remote.actorId);
      s.enableForActor('alpha', s.author.actorId);
      const target = s.addPostEvent(s.other);
      const gone = s.addPostEvent(s.other, { deletedAt: NOW - 5 * MINUTE });
      const fromRemote = s.addReactionEvent(name, { actorId: remote.actorId, postId: target.postId });
      const broken = s.addReactionEvent(name, {}, { raw: '{' });
      const missingPostId = s.addReactionEvent(name, { actorId: s.author.actorId, postId: undefined });
      const deleted = s.addReactionEvent(name, { actorId: s.author.actorId, postId: gone.postId });
      const unknown = s.addReactionEvent(name, {
        actorId: s.author.actorId,
        postId: '00000000-0000-4000-8000-ffffffffffff',
      });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [fromRemote, broken, missingPostId, deleted, unknown].map(({ eventId }) => eventId)),
      ]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(unknown.eventId);
    });

    it(`ローカルのアクターのリモートの投稿への${label}を、本人の ctx で、リモートの投稿者の uri と acct を持つ投稿を渡して届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const remotePost = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'public' });
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: remotePost.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toMatchObject({
        name,
        post: {
          id: remotePost.postId,
          author: { actorId: remote.actorId, uri: 'https://remote.example/users/carol', acct: 'carol@remote.example' },
        },
      });
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reaction.eventId);
    });

    it(`本人が見られないリモートの投稿への${label}は届けず、見られるリモートの投稿への${label}は、同じメッセージの中でも届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const hidden = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'private' });
      const visible = s.seed.addRemotePost(remote, NOW - 19 * MINUTE, { visibility: 'public' });
      const toHidden = s.addReactionEvent(name, { actorId: s.author.actorId, postId: hidden.postId });
      const toVisible = s.addReactionEvent(name, { actorId: s.author.actorId, postId: visible.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [toHidden.eventId, toVisible.eventId])]);

      expect(calledWith(handle)).toEqual([toVisible.eventId]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(toVisible.eventId);
    });

    it(`本人がフォローしているリモートの投稿者の、フォロワー限定の投稿への${label}は届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const followersOnly = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'private' });
      s.seed.addFollow(s.author.actorId, remote.actorId);
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: followersOnly.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reaction.eventId);
    });

    it(`ローカルのアクターのリモートの投稿への${label}は、受け取った反応のイベントも購読するハンドラに、本人のイベントだけを届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      s.enableForActor('alpha', remote.actorId);
      const remotePost = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'public' });
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: remotePost.postId });
      const handle = vi.fn<Handle>(async () => undefined);
      const received = name === 'like.localLikeCreated' ? 'like.receivedLikeCreated' : 'repost.receivedRepostCreated';
      const registry = PluginRegistry.build([pluginOf('alpha', handle, 'actor', [name, received])]);

      await process(s, registry, [messageOf('alpha', [reaction.eventId])]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        [name, s.author.actorId],
      ]);
    });

    it(`本人が見られない投稿への${label}は届けず、本人が見られる投稿への${label}は、同じメッセージの中でも届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const publicPost = s.addPostEvent(s.other);
      const ownPrivate = s.addPostEvent(s.author, { visibility: 'private' });
      const followedPrivate = s.addPostEvent(s.other, { visibility: 'private' });
      const strangerPrivate = s.addPostEvent(s.author, { visibility: 'private' });
      const direct = s.addPostEvent(s.other, { visibility: 'direct' });
      s.seed.addFollow(s.author.actorId, s.other.actorId);
      const reactions = [
        s.addReactionEvent(name, { actorId: s.author.actorId, postId: publicPost.postId }),
        s.addReactionEvent(name, { actorId: s.author.actorId, postId: ownPrivate.postId }),
        s.addReactionEvent(name, { actorId: s.author.actorId, postId: followedPrivate.postId }),
        s.addReactionEvent(name, { actorId: s.author.actorId, postId: direct.postId }),
        s.addReactionEvent(name, { actorId: s.other.actorId, postId: strangerPrivate.postId }),
        s.addReactionEvent(name, { actorId: s.other.actorId, postId: publicPost.postId }),
      ];
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', reactions.map(({ eventId }) => eventId))]);

      expect(calledWith(handle)).toEqual(
        [reactions[0]!, reactions[1]!, reactions[2]!, reactions[5]!].map((r) => r.eventId),
      );
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reactions[5]!.eventId);
    });

    it(`ブロックしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addBlock(s.author.userId, s.other.actorId);
      const target = s.addPostEvent(s.other);
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
    });

    it(`ミュートしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addMute(s.author.userId, s.other.actorId);
      const target = s.addPostEvent(s.other);
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
    });

    it(`本人をブロックしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addBlock(s.other.userId, s.author.actorId);
      const target = s.addPostEvent(s.other);
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
    });

    it(`本人をミュートしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addMute(s.other.userId, s.author.actorId);
      const target = s.addPostEvent(s.other);
      const reaction = s.addReactionEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
    });
  });

  describe.each(
    [
      ['like.localLikeDeleted', 'いいねの取り消し'],
      ['repost.repostDeleted', 'リポストの取り消し'],
    ] as const,
  )('%s', (name, label) => {
    const subscribe = (handle: Handle, scope: 'actor' | 'instance' = 'actor') =>
      PluginRegistry.build([pluginOf('alpha', handle, scope, [name])]);

    it(`ローカルのアクターの${label}を、本人がそのプラグインを有効にしているときだけ、本人の ctx で、投稿の ID だけを渡して届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const target = s.addPostEvent(s.other);
      const mine = s.addUndoEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const theirs = s.addUndoEvent(name, { actorId: s.other.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [mine.eventId, theirs.eventId])]);

      expect(calledWith(handle)).toEqual([mine.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toEqual({
        id: mine.eventId,
        name,
        occurredAt: expect.any(String),
        postId: target.postId,
      });
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(theirs.eventId);
    });

    it(`本人が見られない投稿への${label}も、本文を渡さないので届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const strangerPrivate = s.addPostEvent(s.other, { visibility: 'private' });
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: strangerPrivate.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [undo.eventId])]);

      expect(calledWith(handle)).toEqual([undo.eventId]);
    });

    it(`scope が instance のプラグインには、${label}を届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const target = s.addPostEvent(s.other);
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle, 'instance'), [messageOf('alpha', [undo.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(undo.eventId);
    });

    it(`リモートのアクターの${label}と、項目が無い古い行と、壊れた payload と、投稿が消えている${label}は、届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const remote = s.seed.addRemoteActor('carol');
      s.enableForActor('alpha', remote.actorId);
      s.enableForActor('alpha', s.author.actorId);
      const target = s.addPostEvent(s.other);
      const gone = s.addPostEvent(s.other, { deletedAt: NOW - 5 * MINUTE });
      const fromRemote = s.addUndoEvent(name, { actorId: remote.actorId, postId: target.postId });
      const oldRow = s.addUndoEvent(name, {});
      const broken = s.addUndoEvent(name, {}, { raw: '{' });
      const deleted = s.addUndoEvent(name, { actorId: s.author.actorId, postId: gone.postId });
      const unknown = s.addUndoEvent(name, {
        actorId: s.author.actorId,
        postId: '00000000-0000-4000-8000-ffffffffffff',
      });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [fromRemote, oldRow, broken, deleted, unknown].map(({ eventId }) => eventId)),
      ]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(unknown.eventId);
    });

    it(`ローカルのアクターのリモートの投稿への${label}を、本人の ctx で、投稿の ID だけを渡して届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const remotePost = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'public' });
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: remotePost.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [undo.eventId])]);

      expect(calledWith(handle)).toEqual([undo.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toEqual({
        id: undo.eventId,
        name,
        occurredAt: expect.any(String),
        postId: remotePost.postId,
      });
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(undo.eventId);
    });

    it(`ローカルのアクターのリモートの投稿への${label}は、受け取った反応のイベントも購読するハンドラに、本人のイベントだけを届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      s.enableForActor('alpha', remote.actorId);
      const remotePost = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'public' });
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: remotePost.postId });
      const handle = vi.fn<Handle>(async () => undefined);
      const received = name === 'like.localLikeDeleted' ? 'like.receivedLikeDeleted' : 'repost.receivedRepostDeleted';
      const registry = PluginRegistry.build([pluginOf('alpha', handle, 'actor', [name, received])]);

      await process(s, registry, [messageOf('alpha', [undo.eventId])]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        [name, s.author.actorId],
      ]);
    });

    it(`ブロックしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addBlock(s.author.userId, s.other.actorId);
      const target = s.addPostEvent(s.other);
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [undo.eventId])]);

      expect(calledWith(handle)).toEqual([undo.eventId]);
    });

    it(`ミュートしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addMute(s.author.userId, s.other.actorId);
      const target = s.addPostEvent(s.other);
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [undo.eventId])]);

      expect(calledWith(handle)).toEqual([undo.eventId]);
    });

    it(`本人をブロックしている投稿者の投稿への${label}も届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.seed.addBlock(s.other.userId, s.author.actorId);
      const target = s.addPostEvent(s.other);
      const undo = s.addUndoEvent(name, { actorId: s.author.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [undo.eventId])]);

      expect(calledWith(handle)).toEqual([undo.eventId]);
    });
  });

  it('いいね・リポストとその取り消しの既存の名前だけを購読するハンドラには、他のサーバーの人のいいねとリポストとその取り消しを届けず、確定位置を進める', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    s.enableForActor('alpha', s.author.actorId);
    const remote = s.seed.addRemoteActor('carol');
    const target = s.addPostEvent(s.author);
    const reactions = [
      s.addReactionEvent('like.remoteLikeCreated', { actorId: remote.actorId, postId: target.postId }),
      s.addReactionEvent('repost.repostCreated', { actorId: remote.actorId, postId: target.postId }),
      s.addUndoEvent('like.remoteLikeDeleted', { actorId: remote.actorId, postId: target.postId }),
      s.addUndoEvent('repost.repostDeleted', { actorId: remote.actorId, postId: target.postId }),
    ];
    const handle = vi.fn<Handle>(async () => undefined);
    const registry = PluginRegistry.build([
      pluginOf('alpha', handle, 'actor', [
        'like.localLikeCreated',
        'repost.repostCreated',
        'like.localLikeDeleted',
        'repost.repostDeleted',
      ]),
    ]);

    await process(s, registry, [messageOf('alpha', reactions.map(({ eventId }) => eventId))]);

    expect(handle).not.toHaveBeenCalled();
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reactions.at(-1)!.eventId);
  });

  describe.each(
    [
      ['like.receivedLikeCreated', 'like.remoteLikeCreated', 'いいね'],
      ['repost.receivedRepostCreated', 'repost.repostCreated', 'リポスト'],
    ] as const,
  )('%s', (name, domainName, label) => {
    const subscribe = (handle: Handle, scope: 'actor' | 'instance' = 'actor') =>
      PluginRegistry.build([pluginOf('alpha', handle, scope, [name])]);

    it(`他のサーバーの人の${label}を、投稿者がそのプラグインを有効にしているときだけ、投稿者の ctx で、対象の投稿と反応したアクターを渡して届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const remote = s.seed.addRemoteActor('carol');
      const mine = s.addPostEvent(s.author);
      const theirs = s.addPostEvent(s.other);
      const toMine = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: mine.postId });
      const toTheirs = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: theirs.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [toMine.eventId, toTheirs.eventId])]);

      expect(calledWith(handle)).toEqual([toMine.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toMatchObject({
        id: toMine.eventId,
        name,
        occurredAt: expect.any(String),
        post: { id: mine.postId, author: { actorId: s.author.actorId, username: 'alice' } },
        actor: {
          actorId: remote.actorId,
          username: 'carol',
          uri: 'https://remote.example/users/carol',
          acct: 'carol@remote.example',
        },
      });
      expect(Object.keys(event).sort()).toEqual(['actor', 'id', 'name', 'occurredAt', 'post']);
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(toTheirs.eventId);
    });

    it(`名前を取得できていないリモートのアクターの${label}は、username と acct を null にして届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol', 'remote.example', null);
      const target = s.addPostEvent(s.author);
      const reaction = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(handle.mock.calls[0]![0]).toMatchObject({
        actor: { actorId: remote.actorId, username: null, uri: 'https://remote.example/users/carol', acct: null },
      });
    });

    it(`scope が instance のプラグインには、他のサーバーの人の${label}を届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const remote = s.seed.addRemoteActor('carol');
      const target = s.addPostEvent(s.author);
      const reaction = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle, 'instance'), [messageOf('alpha', [reaction.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reaction.eventId);
    });

    it(`リモートの投稿への${label}と、アクターが見つからない${label}と、壊れた payload と、投稿が消えている${label}は、届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const remotePost = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'public' });
      const mine = s.addPostEvent(s.author);
      const gone = s.addPostEvent(s.author, { deletedAt: NOW - 5 * MINUTE });
      const toRemotePost = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: remotePost.postId });
      const unknownActor = s.addReactionEvent(domainName, {
        actorId: '00000000-0000-4000-8000-ffffffffffff',
        postId: mine.postId,
      });
      const broken = s.addReactionEvent(domainName, {}, { raw: '{' });
      const missingPostId = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: undefined });
      const deleted = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: gone.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [toRemotePost, unknownActor, broken, missingPostId, deleted].map(({ eventId }) => eventId)),
      ]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(deleted.eventId);
    });

    it(`投稿者がそのアクターをブロックしているときは、${label}を届けずに確定位置を進め、ブロックしていないアクターの${label}は届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const blocked = s.seed.addRemoteActor('carol');
      const other = s.seed.addRemoteActor('dave');
      s.seed.addBlock(s.author.userId, blocked.actorId);
      const target = s.addPostEvent(s.author);
      const fromBlocked = s.addReactionEvent(domainName, { actorId: blocked.actorId, postId: target.postId });
      const fromOther = s.addReactionEvent(domainName, { actorId: other.actorId, postId: target.postId });
      const afterBlocked = s.addReactionEvent(domainName, { actorId: blocked.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [fromBlocked.eventId, fromOther.eventId, afterBlocked.eventId]),
      ]);

      expect(calledWith(handle)).toEqual([fromOther.eventId]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(afterBlocked.eventId);
    });

    it(`投稿者がそのアクターをミュートしていても、${label}を届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      s.seed.addMute(s.author.userId, remote.actorId);
      const target = s.addPostEvent(s.author);
      const reaction = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
    });

    it(`投稿者が見られない公開範囲の投稿への${label}も、投稿者の投稿なので届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const direct = s.addPostEvent(s.author, { visibility: 'direct' });
      const reaction = s.addReactionEvent(domainName, { actorId: remote.actorId, postId: direct.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
    });
  });

  describe.each(
    [
      {
        received: 'like.receivedLikeCreated',
        own: 'like.localLikeCreated',
        label: 'いいね',
        add: (s: ReturnType<typeof setup>, payload: Readonly<Record<string, unknown>>) =>
          s.addReactionEvent('like.localLikeCreated', payload),
      },
      {
        received: 'repost.receivedRepostCreated',
        own: 'repost.repostCreated',
        label: 'リポスト',
        add: (s: ReturnType<typeof setup>, payload: Readonly<Record<string, unknown>>) =>
          s.addReactionEvent('repost.repostCreated', payload),
      },
      {
        received: 'like.receivedLikeDeleted',
        own: 'like.localLikeDeleted',
        label: 'いいねの取り消し',
        add: (s: ReturnType<typeof setup>, payload: Readonly<Record<string, unknown>>) =>
          s.addUndoEvent('like.localLikeDeleted', payload),
      },
      {
        received: 'repost.receivedRepostDeleted',
        own: 'repost.repostDeleted',
        label: 'リポストの取り消し',
        add: (s: ReturnType<typeof setup>, payload: Readonly<Record<string, unknown>>) =>
          s.addUndoEvent('repost.repostDeleted', payload),
      },
    ] as const,
  )('ローカルのアクターの反応を投稿者に届ける: $received', ({ received, own, label, add }) => {
    const handlerOf = (handle: Handle, events: readonly PluginEventName[]) =>
      PluginRegistry.build([pluginOf('alpha', handle, 'actor', events)]);
    const sources = (s: ReturnType<typeof setup>) => {
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const target = s.addPostEvent(s.author);
      return { target, reaction: add(s, { actorId: s.other.actorId, postId: target.postId }) };
    };

    it(`ローカルのアクターのローカルの投稿への${label}を、${received} で投稿者の ctx に、ローカルのアクターを名前で表して届け、本人には届けない`, async () => {
      quiet();
      const s = setup();
      const { reaction } = sources(s);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle, [received]), [messageOf('alpha', [reaction.eventId])]);

      expect(calledWith(handle)).toEqual([reaction.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toMatchObject({
        id: reaction.eventId,
        name: received,
        actor: { actorId: s.other.actorId, username: 'bob', uri: 'https://iori.test/users/bob', acct: 'bob' },
      });
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reaction.eventId);
    });

    it(`${own} だけを購読するハンドラには、投稿者への${label}を届けず、本人の${label}だけを届ける`, async () => {
      quiet();
      const s = setup();
      const { reaction } = sources(s);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle, [own]), [messageOf('alpha', [reaction.eventId])]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        [own, s.other.actorId],
      ]);
    });

    it(`${own} と ${received} の両方を購読するハンドラには、本人と投稿者の両方が有効にしているとき、本人、投稿者の順に2回届ける`, async () => {
      quiet();
      const s = setup();
      const { reaction } = sources(s);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle, [own, received]), [messageOf('alpha', [reaction.eventId])]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.id, event.name, ctx.actor?.id])).toEqual([
        [reaction.eventId, own, s.other.actorId],
        [reaction.eventId, received, s.author.actorId],
      ]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(reaction.eventId);
    });

    it(`投稿者への${label}が失敗したら、確定位置を進めず、次の実行で本人と投稿者の両方にもう一度届ける`, async () => {
      quiet();
      const s = setup();
      const { reaction } = sources(s);
      let broken = true;
      const handle = vi.fn<Handle>(async (_event, ctx) => {
        if (broken && ctx.actor?.id === s.author.actorId) throw new Error('boom');
      });
      const registry = handlerOf(handle, [own, received]);

      await process(s, registry, [messageOf('alpha', [reaction.eventId])]);
      const failed = s.events.cursor('alpha', 'on-post');
      broken = false;
      s.fixture.sqlite.prepare(
        'UPDATE plugin_event_cursors SET in_flight_since = ?, generation = 2 WHERE plugin_id = ?',
      ).run(NOW, 'alpha');
      await process(s, registry, [messageOf('alpha', [reaction.eventId], 2)]);

      expect(failed).toMatchObject({ confirmed_event_id: '', consecutive_failures: 1 });
      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        [own, s.other.actorId],
        [received, s.author.actorId],
        [own, s.other.actorId],
        [received, s.author.actorId],
      ]);
      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: reaction.eventId,
        consecutive_failures: 0,
      });
    });

    it(`投稿者への${label}の失敗が上限回数に達したら、そのイベントを飛ばして確定位置を進める`, async () => {
      const error = quiet();
      const s = setup();
      s.startCursor('alpha', { failures: 4 });
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const target = s.addPostEvent(s.author);
      const reaction = add(s, { actorId: s.other.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async (_event, ctx) => {
        if (ctx.actor?.id === s.author.actorId) throw new Error('boom');
      });

      await process(s, handlerOf(handle, [own, received]), [messageOf('alpha', [reaction.eventId])]);

      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: reaction.eventId,
        consecutive_failures: 0,
      });
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('gave up'),
        expect.objectContaining({ eventId: reaction.eventId, failures: 5 }),
      );
    });

    it(`自分の投稿への自分の${label}は、本人には届け、投稿者への ${received} は届けない`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.startCursor('beta');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('beta', s.author.actorId);
      const target = s.addPostEvent(s.author);
      const mine = add(s, { actorId: s.author.actorId, postId: target.postId });
      const both = vi.fn<Handle>(async () => undefined);
      const receivedOnly = vi.fn<Handle>(async () => undefined);
      const registry = PluginRegistry.build([
        pluginOf('alpha', both, 'actor', [own, received]),
        pluginOf('beta', receivedOnly, 'actor', [received]),
      ]);

      await process(s, registry, [messageOf('alpha', [mine.eventId]), messageOf('beta', [mine.eventId])]);

      expect(both.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([[own, s.author.actorId]]);
      expect(receivedOnly).not.toHaveBeenCalled();
      expect(s.events.cursor('beta', 'on-post')?.confirmed_event_id).toBe(mine.eventId);
    });

    it(`投稿者が反応したローカルのアクターをブロックしているときは、${label}の ${received} を届けずに本人の${label}だけを届け、ミュートしているときは届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const muted = s.seed.addLocalActor('carol');
      s.enableForActor('alpha', muted.actorId);
      s.seed.addBlock(s.author.userId, s.other.actorId);
      s.seed.addMute(s.author.userId, muted.actorId);
      const target = s.addPostEvent(s.author);
      const fromBlocked = add(s, { actorId: s.other.actorId, postId: target.postId });
      const fromMuted = add(s, { actorId: muted.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle, [own, received]), [
        messageOf('alpha', [fromBlocked.eventId, fromMuted.eventId]),
      ]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.id, event.name, ctx.actor?.id])).toEqual([
        [fromBlocked.eventId, own, s.other.actorId],
        [fromMuted.eventId, own, muted.actorId],
        [fromMuted.eventId, received, s.author.actorId],
      ]);
    });

    it(`本人への${label}の後で残り時間が 5 秒を下回ったら、投稿者へ届けず、失敗に数えず、確定位置を進めず、次の実行で本人と投稿者の両方に届けて確定位置を進める`, async () => {
      quiet();
      const s = setup();
      const { reaction } = sources(s);
      let clock = NOW;
      const handle = vi.fn<Handle>(async () => {
        clock += 26_000;
      });
      const registry = handlerOf(handle, [own, received]);

      await process(s, registry, [messageOf('alpha', [reaction.eventId])], { now: () => clock });
      const interrupted = s.events.cursor('alpha', 'on-post');
      const interruptedCalls = handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id]);
      s.fixture.sqlite.prepare(
        'UPDATE plugin_event_cursors SET in_flight_since = ?, generation = 2 WHERE plugin_id = ?',
      ).run(NOW, 'alpha');
      await process(s, registry, [messageOf('alpha', [reaction.eventId], 2)]);

      expect(interruptedCalls).toEqual([[own, s.other.actorId]]);
      expect(interrupted).toMatchObject({ confirmed_event_id: '', consecutive_failures: 0 });
      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        [own, s.other.actorId],
        [own, s.other.actorId],
        [received, s.author.actorId],
      ]);
      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: reaction.eventId,
        consecutive_failures: 0,
      });
    });
  });

  describe.each(
    [
      {
        domain: 'follow.followRequested',
        label: 'フォローの依頼',
        deliveries: [
          { name: 'follow.localFollowRequested', recipient: 'follower' },
          { name: 'follow.receivedFollowRequested', recipient: 'following' },
        ],
      },
      {
        domain: 'follow.followAccepted',
        label: 'フォローの承認',
        deliveries: [
          { name: 'follow.localFollowAccepted', recipient: 'following' },
          { name: 'follow.receivedFollowAccepted', recipient: 'follower' },
        ],
      },
      {
        domain: 'follow.followRejected',
        label: 'フォローの拒否',
        deliveries: [{ name: 'follow.receivedFollowRejected', recipient: 'follower' }],
      },
      {
        domain: 'follow.undoFollowingProcessed',
        label: 'フォローの解除',
        deliveries: [
          { name: 'follow.localFollowUndone', recipient: 'follower' },
          { name: 'follow.receivedFollowUndone', recipient: 'following' },
        ],
      },
    ] as const,
  )('フォローのイベントをローカルのアクターに届ける: $domain', ({ domain, label, deliveries }) => {
    const names = deliveries.map((delivery) => delivery.name);
    const registryOf = (
      handle: Handle,
      subscribed: readonly PluginEventName[] = names,
      scope: 'actor' | 'instance' = 'actor',
    ) => PluginRegistry.build([pluginOf('alpha', handle, scope, subscribed)]);
    const deliveredTo = (handle: ReturnType<typeof vi.fn<Handle>>) =>
      handle.mock.calls.map((
        [event, ctx],
      ) => [event.name, ctx.actor?.id, 'actor' in event ? event.actor.actorId : undefined]);

    it(`ローカル同士の${label}は、本人の側、受け取った側の順に、それぞれの ctx で相手のアクターを渡して届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: s.other.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(deliveredTo(handle)).toEqual(
        deliveries.map((delivery) =>
          delivery.recipient === 'follower'
            ? [delivery.name, s.author.actorId, s.other.actorId]
            : [delivery.name, s.other.actorId, s.author.actorId]
        ),
      );
      expect(handle.mock.calls[0]![0]).toMatchObject({
        id: follow.eventId,
        occurredAt: new Date(FOLLOW_AT + 1).toISOString(),
      });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`自分自身へのフォローの${label}は、本人の側だけを届け、受け取った側は届けない`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: s.author.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(deliveredTo(handle)).toEqual(
        deliveries.filter((delivery) => !delivery.name.includes('received')).map((
          delivery,
        ) => [delivery.name, s.author.actorId, s.author.actorId]),
      );
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`フォローする側だけがローカルの${label}は、フォローする側に当たるものだけを、リモートの相手の acct で届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: remote.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(deliveredTo(handle)).toEqual(
        deliveries.filter((delivery) => delivery.recipient === 'follower').map((
          delivery,
        ) => [delivery.name, s.author.actorId, remote.actorId]),
      );
      if (deliveries.some((delivery) => delivery.recipient === 'follower')) {
        expect(handle.mock.calls[0]![0]).toMatchObject({
          actor: {
            actorId: remote.actorId,
            username: 'carol',
            uri: 'https://remote.example/users/carol',
            acct: 'carol@remote.example',
          },
        });
      }
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`フォローされる側だけがローカルの${label}は、フォローされる側に当たるものだけを届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.other.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const follow = s.addFollowEvent(domain, { followerId: remote.actorId, followingId: s.other.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(deliveredTo(handle)).toEqual(
        deliveries.filter((delivery) => delivery.recipient === 'following').map((
          delivery,
        ) => [delivery.name, s.other.actorId, remote.actorId]),
      );
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`名前を取得できていないリモートの相手の${label}は、username と acct を null にして届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const remote = s.seed.addRemoteActor('carol', 'remote.example', null);
      const follow = s.addFollowEvent(domain, {
        followerId: deliveries[0]!.recipient === 'follower' ? s.author.actorId : remote.actorId,
        followingId: deliveries[0]!.recipient === 'follower' ? remote.actorId : s.other.actorId,
      });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(handle.mock.calls[0]![0]).toMatchObject({
        actor: { actorId: remote.actorId, username: null, uri: 'https://remote.example/users/carol', acct: null },
      });
    });

    it(`受け取る側がプラグインを有効にしていなければ、その側には${label}を届けず、確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: s.other.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(deliveredTo(handle)).toEqual(
        deliveries.filter((delivery) => delivery.recipient === 'follower').map((
          delivery,
        ) => [delivery.name, s.author.actorId, s.other.actorId]),
      );
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`受け取った側が相手をブロックしているときは、受け取った側への${label}を届けず、本人の側は届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const receivedRecipient = deliveries.find((delivery) => delivery.name.includes('received'))!.recipient;
      const [blocker, blocked] = receivedRecipient === 'follower' ? [s.author, s.other] : [s.other, s.author];
      s.seed.addBlock(blocker.userId, blocked.actorId);
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: s.other.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(deliveredTo(handle).map(([name]) => name)).toEqual(
        deliveries.filter((delivery) => !delivery.name.includes('received')).map((delivery) => delivery.name),
      );
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`相手のアクターが見つからない${label}は、届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const missing = '00000000-0000-4000-8000-0000000000ff';
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: missing });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [follow.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });

    it(`下限より前に起きた${label}は届けずに確定位置を進め、下限ちょうどの${label}から届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const payload = { followerId: s.author.actorId, followingId: s.other.actorId };
      const before = s.addFollowEvent(domain, payload, { occurredAt: FOLLOW_FLOOR - 1 });
      const atFloor = s.addFollowEvent(domain, payload, { occurredAt: FOLLOW_FLOOR });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle), [messageOf('alpha', [before.eventId, atFloor.eventId])]);

      expect(new Set(handle.mock.calls.map(([event]) => event.id))).toEqual(new Set([atFloor.eventId]));
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(atFloor.eventId);
    });

    it(`scope が instance のプラグインには${label}を届けず、確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const follow = s.addFollowEvent(domain, { followerId: s.author.actorId, followingId: s.other.actorId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, registryOf(handle, names, 'instance'), [messageOf('alpha', [follow.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });
  });

  describe('フォローのイベントの購読の選び方', () => {
    const bothSides = (s: ReturnType<typeof setup>) => {
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      return { followerId: s.author.actorId, followingId: s.other.actorId };
    };

    it('本人の側の名前だけを購読するハンドラには、受け取った側を届けない', async () => {
      quiet();
      const s = setup();
      const follow = s.addFollowEvent('follow.followRequested', bothSides(s));
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, PluginRegistry.build([pluginOf('alpha', handle, 'actor', ['follow.localFollowRequested'])]), [
        messageOf('alpha', [follow.eventId]),
      ]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        ['follow.localFollowRequested', s.author.actorId],
      ]);
    });

    it('受け取った側の名前だけを購読するハンドラには、本人の側を届けない', async () => {
      quiet();
      const s = setup();
      const follow = s.addFollowEvent('follow.followRequested', bothSides(s));
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, PluginRegistry.build([pluginOf('alpha', handle, 'actor', ['follow.receivedFollowRequested'])]), [
        messageOf('alpha', [follow.eventId]),
      ]);

      expect(handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id])).toEqual([
        ['follow.receivedFollowRequested', s.other.actorId],
      ]);
    });

    it('ブロックによるフォローの解除は、どの名前を購読していても届けず、確定位置を進める', async () => {
      quiet();
      const s = setup();
      const follow = s.addFollowEvent('follow.followRemovedByBlock', bothSides(s));
      const handle = vi.fn<Handle>(async () => undefined);
      const allFollowNames = [
        'follow.localFollowRequested',
        'follow.receivedFollowRequested',
        'follow.localFollowAccepted',
        'follow.receivedFollowAccepted',
        'follow.receivedFollowRejected',
        'follow.localFollowUndone',
        'follow.receivedFollowUndone',
      ] as const;

      await process(s, PluginRegistry.build([pluginOf('alpha', handle, 'actor', allFollowNames)]), [
        messageOf('alpha', [follow.eventId]),
      ]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(follow.eventId);
    });
  });

  describe.each(['post.created', 'post.updated'] as const)('DM の宛先のローカルのアクターに届ける: %s', (name) => {
    const uriOf = (actor: { username: string }) => `https://iori.test/users/${actor.username}`;
    const handlerOf = (handle: Handle, scope: 'actor' | 'instance' = 'actor') =>
      PluginRegistry.build([pluginOf('alpha', handle, scope, [name])]);
    const sources = (s: ReturnType<typeof setup>, uris: readonly string[] = [uriOf(s.author), uriOf(s.other)]) => {
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      return s.addPostEvent(s.author, { visibility: 'direct', eventName: name, participantActorUris: uris });
    };
    const deliveredTo = (handle: ReturnType<typeof vi.fn<Handle>>) =>
      handle.mock.calls.map(([event, ctx]) => [event.name, ctx.actor?.id]);

    it('投稿者に加えて宛先に、宛先の ctx で届け、payload に投稿者の URI が含まれていても投稿者への配送は1回だけにする', async () => {
      quiet();
      const s = setup();
      const dm = sources(s);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [dm.eventId])]);

      expect(deliveredTo(handle)).toEqual([[name, s.author.actorId], [name, s.other.actorId]]);
      const [event, ctx] = handle.mock.calls[1]!;
      expect(event).toMatchObject({ id: dm.eventId, name, post: { id: dm.postId, visibility: 'direct' } });
      expect(ctx.actor).toEqual({ id: s.other.actorId, username: 'bob' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(dm.eventId);
    });

    it('宛先が複数でも、payload の順に1人ずつ届け、同じ宛先が重複していても1回だけにする', async () => {
      quiet();
      const s = setup();
      const carol = s.seed.addLocalActor('carol');
      s.enableForActor('alpha', carol.actorId);
      const dm = sources(s, [uriOf(carol), uriOf(s.other), uriOf(carol)]);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [dm.eventId])]);

      expect(deliveredTo(handle)).toEqual([
        [name, s.author.actorId],
        [name, carol.actorId],
        [name, s.other.actorId],
      ]);
    });

    it('宛先が複数のとき、先の宛先のハンドラが event.post.content を書き換えても、後の宛先には元の値を届ける', async () => {
      quiet();
      const s = setup();
      const carol = s.seed.addLocalActor('carol');
      s.enableForActor('alpha', carol.actorId);
      const dm = sources(s, [uriOf(carol), uriOf(s.other)]);
      const seen: Array<readonly [string | undefined, string]> = [];
      const handle = vi.fn<Handle>(async (event, ctx) => {
        if (event.name !== name) return;
        seen.push([ctx.actor?.id, event.post.content]);
        if (ctx.actor?.id === carol.actorId) (event.post as { content: string }).content = 'tampered';
      });

      await process(s, handlerOf(handle), [messageOf('alpha', [dm.eventId])]);

      const [authorSeen, carolSeen, otherSeen] = seen;
      expect(seen.map(([actorId]) => actorId)).toEqual([s.author.actorId, carol.actorId, s.other.actorId]);
      expect(carolSeen![1]).not.toBe('tampered');
      expect(otherSeen![1]).toBe(authorSeen![1]);
    });

    it('instance のプラグインには DM を届けない', async () => {
      quiet();
      const s = setup();
      const dm = sources(s);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle, 'instance'), [messageOf('alpha', [dm.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(dm.eventId);
    });

    it('宛先が投稿者をブロックしていれば宛先に届けず、ミュートしていても届ける', async () => {
      quiet();
      const s = setup();
      const carol = s.seed.addLocalActor('carol');
      s.enableForActor('alpha', carol.actorId);
      s.seed.addBlock(s.other.userId, s.author.actorId);
      s.seed.addMute(carol.userId, s.author.actorId);
      const dm = sources(s, [uriOf(s.other), uriOf(carol)]);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [dm.eventId])]);

      expect(deliveredTo(handle)).toEqual([[name, s.author.actorId], [name, carol.actorId]]);
    });

    it('宛先がプラグインを無効にしていれば宛先に届けない', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const dm = s.addPostEvent(s.author, {
        visibility: 'direct',
        eventName: name,
        participantActorUris: [uriOf(s.other)],
      });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [dm.eventId])]);

      expect(deliveredTo(handle)).toEqual([[name, s.author.actorId]]);
    });

    it('リモートの宛先と、URI で引けない宛先には届けない', async () => {
      quiet();
      const s = setup();
      const remote = s.seed.addRemoteActor('dave');
      const dm = sources(s, [
        `https://${remote.host}/users/${remote.username}`,
        'https://iori.test/users/nobody',
      ]);
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [dm.eventId])]);

      expect(deliveredTo(handle)).toEqual([[name, s.author.actorId]]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(dm.eventId);
    });

    it('宛先への配送が失敗したら、確定位置を進めず、次の実行で投稿者と宛先の両方に配送し直す', async () => {
      quiet();
      const s = setup();
      const dm = sources(s);
      let broken = true;
      const handle = vi.fn<Handle>(async (_event, ctx) => {
        if (broken && ctx.actor?.id === s.other.actorId) throw new Error('boom');
      });
      const registry = handlerOf(handle);

      await process(s, registry, [messageOf('alpha', [dm.eventId])]);
      const failed = s.events.cursor('alpha', 'on-post');
      broken = false;
      s.fixture.sqlite.prepare(
        'UPDATE plugin_event_cursors SET in_flight_since = ?, generation = 2 WHERE plugin_id = ?',
      ).run(NOW, 'alpha');
      await process(s, registry, [messageOf('alpha', [dm.eventId], 2)]);

      expect(failed).toMatchObject({ confirmed_event_id: '', consecutive_failures: 1 });
      expect(deliveredTo(handle)).toEqual([
        [name, s.author.actorId],
        [name, s.other.actorId],
        [name, s.author.actorId],
        [name, s.other.actorId],
      ]);
      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: dm.eventId,
        consecutive_failures: 0,
      });
    });

    it('payload に宛先の無い DM は、投稿者にだけ届ける', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const noPayload = s.addPostEvent(s.author, { visibility: 'direct', eventName: name });
      const empty = s.addPostEvent(s.author, { visibility: 'direct', eventName: name, participantActorUris: [] });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [noPayload.eventId, empty.eventId])]);

      expect(deliveredTo(handle)).toEqual([[name, s.author.actorId], [name, s.author.actorId]]);
    });

    it('公開の投稿は、payload に宛先があっても宛先に届けない', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId);
      const post = s.addPostEvent(s.author, {
        visibility: 'public',
        eventName: name,
        participantActorUris: [uriOf(s.other)],
      });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, handlerOf(handle), [messageOf('alpha', [post.eventId])]);

      expect(deliveredTo(handle)).toEqual([[name, s.author.actorId]]);
    });
  });

  it('ローカルのアクターの取り消しの payload に項目が無い古い行は、投稿者にも届けずに確定位置を進める', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    s.enableForActor('alpha', s.author.actorId);
    const oldLike = s.addUndoEvent('like.localLikeDeleted', { actorId: undefined, postId: undefined });
    const oldRepost = s.addUndoEvent('repost.repostDeleted', { actorId: undefined, postId: undefined });
    const handle = vi.fn<Handle>(async () => undefined);
    const registry = PluginRegistry.build([
      pluginOf('alpha', handle, 'actor', ['like.receivedLikeDeleted', 'repost.receivedRepostDeleted']),
    ]);

    await process(s, registry, [messageOf('alpha', [oldLike.eventId, oldRepost.eventId])]);

    expect(handle).not.toHaveBeenCalled();
    expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(oldRepost.eventId);
  });

  it('本人の名前と受け取った名前の両方を購読するハンドラには、ローカルのアクターの反応を本人、投稿者の順に、リモートのアクターの反応を投稿者にだけ届ける', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    s.enableForActor('alpha', s.author.actorId);
    s.enableForActor('alpha', s.other.actorId);
    const remote = s.seed.addRemoteActor('carol');
    const target = s.addPostEvent(s.other);
    const mine = s.addPostEvent(s.author);
    const byLocal = s.addReactionEvent('repost.repostCreated', { actorId: s.author.actorId, postId: target.postId });
    const byRemote = s.addReactionEvent('repost.repostCreated', { actorId: remote.actorId, postId: mine.postId });
    const handle = vi.fn<Handle>(async () => undefined);
    const registry = PluginRegistry.build([
      pluginOf('alpha', handle, 'actor', ['repost.repostCreated', 'repost.receivedRepostCreated']),
    ]);

    await process(s, registry, [messageOf('alpha', [byLocal.eventId, byRemote.eventId])]);

    expect(handle.mock.calls.map(([event, ctx]) => [event.id, event.name, ctx.actor?.id])).toEqual([
      [byLocal.eventId, 'repost.repostCreated', s.author.actorId],
      [byLocal.eventId, 'repost.receivedRepostCreated', s.other.actorId],
      [byRemote.eventId, 'repost.receivedRepostCreated', s.author.actorId],
    ]);
  });

  describe.each(
    [
      ['like.receivedLikeDeleted', 'like.remoteLikeDeleted', 'いいねの取り消し'],
      ['repost.receivedRepostDeleted', 'repost.repostDeleted', 'リポストの取り消し'],
    ] as const,
  )('%s', (name, domainName, label) => {
    const subscribe = (handle: Handle, scope: 'actor' | 'instance' = 'actor') =>
      PluginRegistry.build([pluginOf('alpha', handle, scope, [name])]);

    it(`他のサーバーの人の${label}を、投稿者がそのプラグインを有効にしているときだけ、投稿者の ctx で、投稿の ID と反応したアクターを渡して届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      s.enableForActor('alpha', s.other.actorId, false);
      const remote = s.seed.addRemoteActor('carol');
      const mine = s.addPostEvent(s.author);
      const theirs = s.addPostEvent(s.other);
      const toMine = s.addUndoEvent(domainName, { actorId: remote.actorId, postId: mine.postId });
      const toTheirs = s.addUndoEvent(domainName, { actorId: remote.actorId, postId: theirs.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [toMine.eventId, toTheirs.eventId])]);

      expect(calledWith(handle)).toEqual([toMine.eventId]);
      const [event, ctx] = handle.mock.calls[0]!;
      expect(event).toEqual({
        id: toMine.eventId,
        name,
        occurredAt: expect.any(String),
        postId: mine.postId,
        actor: {
          actorId: remote.actorId,
          username: 'carol',
          uri: 'https://remote.example/users/carol',
          acct: 'carol@remote.example',
        },
      });
      expect(ctx.actor).toEqual({ id: s.author.actorId, username: 'alice' });
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(toTheirs.eventId);
    });

    it(`scope が instance のプラグインには、他のサーバーの人の${label}を届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      const remote = s.seed.addRemoteActor('carol');
      const target = s.addPostEvent(s.author);
      const undo = s.addUndoEvent(domainName, { actorId: remote.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle, 'instance'), [messageOf('alpha', [undo.eventId])]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(undo.eventId);
    });

    it(`項目が無い古い行と、壊れた payload と、リモートの投稿への${label}と、アクターが見つからない${label}と、投稿が消えている${label}は、届けずに確定位置を進める`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      const remotePost = s.seed.addRemotePost(remote, NOW - 20 * MINUTE, { visibility: 'public' });
      const mine = s.addPostEvent(s.author);
      const gone = s.addPostEvent(s.author, { deletedAt: NOW - 5 * MINUTE });
      const oldRow = s.addUndoEvent(domainName, { actorId: undefined, postId: undefined });
      const broken = s.addUndoEvent(domainName, {}, { raw: '{' });
      const toRemotePost = s.addUndoEvent(domainName, { actorId: remote.actorId, postId: remotePost.postId });
      const unknownActor = s.addUndoEvent(domainName, {
        actorId: '00000000-0000-4000-8000-ffffffffffff',
        postId: mine.postId,
      });
      const deleted = s.addUndoEvent(domainName, { actorId: remote.actorId, postId: gone.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [oldRow, broken, toRemotePost, unknownActor, deleted].map(({ eventId }) => eventId)),
      ]);

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(deleted.eventId);
    });

    it(`投稿者がそのアクターをブロックしているときは、${label}を届けずに確定位置を進め、ブロックしていないアクターの${label}は届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const blocked = s.seed.addRemoteActor('carol');
      const other = s.seed.addRemoteActor('dave');
      s.seed.addBlock(s.author.userId, blocked.actorId);
      const target = s.addPostEvent(s.author);
      const fromBlocked = s.addUndoEvent(domainName, { actorId: blocked.actorId, postId: target.postId });
      const fromOther = s.addUndoEvent(domainName, { actorId: other.actorId, postId: target.postId });
      const afterBlocked = s.addUndoEvent(domainName, { actorId: blocked.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [
        messageOf('alpha', [fromBlocked.eventId, fromOther.eventId, afterBlocked.eventId]),
      ]);

      expect(calledWith(handle)).toEqual([fromOther.eventId]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(afterBlocked.eventId);
    });

    it(`投稿者がそのアクターをミュートしていても、${label}を届ける`, async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha');
      s.enableForActor('alpha', s.author.actorId);
      const remote = s.seed.addRemoteActor('carol');
      s.seed.addMute(s.author.userId, remote.actorId);
      const target = s.addPostEvent(s.author);
      const undo = s.addUndoEvent(domainName, { actorId: remote.actorId, postId: target.postId });
      const handle = vi.fn<Handle>(async () => undefined);

      await process(s, subscribe(handle), [messageOf('alpha', [undo.eventId])]);

      expect(calledWith(handle)).toEqual([undo.eventId]);
    });
  });

  describe('プラグインの呼び出しの外で例外が出たとき', () => {
    it('そのイベントの連続失敗回数を1増やし、確定位置を進めず、残りのイベントを処理せず、プラグイン単位の失敗回数を増やさない', async () => {
      const error = quiet();
      const s = setup();
      s.startCursor('alpha');
      const first = s.addPostEvent(s.author);
      const second = s.addPostEvent(s.author);
      const handle = vi.fn<Handle>(async () => undefined);

      const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
        messageOf('alpha', [first.eventId, second.eventId]),
      ], { createContext: throwingContext });

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: '',
        sent_event_id: '',
        in_flight_since: null,
        consecutive_failures: 1,
      });
      expect(s.installation('alpha')?.consecutive_failures ?? 0).toBe(0);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('threw'),
        expect.objectContaining({ eventId: first.eventId, error: 'context boom' }),
      );
      expect(acks[0]).toHaveBeenCalledOnce();
    });

    it('同じイベントで 5 回目に例外が出たら、そのイベントを飛ばして確定位置を進め、連続失敗回数を 0 に戻す', async () => {
      const error = quiet();
      const s = setup();
      s.startCursor('alpha', { failures: 4 });
      const first = s.addPostEvent(s.author);
      const second = s.addPostEvent(s.author);
      const handle = vi.fn<Handle>(async () => undefined);
      const registry = PluginRegistry.build([pluginOf('alpha', handle)]);

      await process(s, registry, [
        messageOf('alpha', [first.eventId, second.eventId]),
      ], { createContext: throwingContext });

      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: first.eventId,
        sent_event_id: first.eventId,
        in_flight_since: null,
        consecutive_failures: 0,
      });
      expect(s.installation('alpha')?.consecutive_failures ?? 0).toBe(0);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('gave up'),
        expect.objectContaining({ eventId: first.eventId, failures: 5, cause: 'threw', error: 'context boom' }),
      );
      expect(s.fixture.sqlite.prepare('SELECT reason, skipped_to_event_id FROM plugin_failures').all()).toEqual([
        { reason: 'skippedAfterConsecutiveFailures', skipped_to_event_id: first.eventId },
      ]);

      s.fixture.sqlite.prepare(
        'UPDATE plugin_event_cursors SET in_flight_since = ?, generation = 2 WHERE plugin_id = ?',
      ).run(NOW, 'alpha');
      await process(s, registry, [messageOf('alpha', [second.eventId], 2)]);

      expect(calledWith(handle)).toEqual([second.eventId]);
      expect(s.events.cursor('alpha', 'on-post')?.confirmed_event_id).toBe(second.eventId);
    });

    it('イベントを読む前の例外は、どのイベントの失敗にも数えず、処理中を解く', async () => {
      quiet();
      const s = setup();
      s.startCursor('alpha', { failures: 2 });
      const posted = s.addPostEvent(s.author);
      const handle = vi.fn<Handle>(async () => undefined);

      const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
        messageOf('alpha', [posted.eventId]),
      ], {
        createEventPorts: () => ({
          ...realEventPorts(s),
          source: {
            ...createD1PluginEventSource(s.fixture.db),
            readByIds: async () => {
              throw new Error('read boom');
            },
          },
        }),
      });

      expect(handle).not.toHaveBeenCalled();
      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: '',
        in_flight_since: null,
        consecutive_failures: 2,
      });
      expect(acks[0]).toHaveBeenCalledOnce();
    });

    it('失敗の記録そのものが例外で失敗しても、ログを出して終え、処理中を解く', async () => {
      const error = quiet();
      const s = setup();
      s.startCursor('alpha', { failures: 1 });
      const posted = s.addPostEvent(s.author);

      const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', async () => undefined)]), [
        messageOf('alpha', [posted.eventId]),
      ], {
        createContext: throwingContext,
        createEventPorts: () => {
          const ports = realEventPorts(s);
          return {
            ...ports,
            cursorStore: {
              ...ports.cursorStore,
              recordFailure: async () => {
                throw new Error('record boom');
              },
            },
          };
        },
      });

      expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
        confirmed_event_id: '',
        in_flight_since: null,
        consecutive_failures: 1,
      });
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('failed.'),
        expect.objectContaining({ error: 'record boom' }),
      );
      expect(acks[0]).toHaveBeenCalledOnce();
    });
  });

  it('プラグインが無効になっていたら、ハンドラを呼ばず、確定位置を進めず、処理中だけを解く', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    s.fixture.sqlite.prepare('INSERT INTO plugin_installations(plugin_id, enabled, updated_at) VALUES (?, 0, 0)').run(
      'alpha',
    );
    const posted = s.addPostEvent(s.author);
    const handle = vi.fn<Handle>(async () => undefined);

    const { acks } = await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [posted.eventId]),
    ]);

    expect(handle).not.toHaveBeenCalled();
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: '',
      sent_event_id: '',
      in_flight_since: null,
    });
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('有効で停止中でないプラグインの呼び出しを用意できないとき、そのイベントを届けずに確定位置を進め、理由を残す', async () => {
    const error = quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.author);
    const handle = vi.fn<Handle>(async () => undefined);
    const plugin = definePlugin({
      id: 'alpha',
      apiVersion: '^0.1.0',
      scope: 'instance',
      settings: { instance: z.object({ limit: z.number() }) },
      extensions: { events: [{ name: 'on-post', events: ['post.created'], handle }] },
    });

    await process(s, PluginRegistry.build([plugin]), [messageOf('alpha', [first.eventId, second.eventId])]);

    expect(handle).not.toHaveBeenCalled();
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: second.eventId,
      in_flight_since: null,
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('could not be prepared'),
      expect.objectContaining({ eventId: first.eventId }),
    );
  });

  it('メッセージ全体の上限を超えたら、残りのイベントを呼ばずに止め、確定した位置までを残す', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.author);
    let clock = NOW;
    const handle = vi.fn<Handle>(async () => {
      clock += 31_000;
    });

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId]),
    ], { now: () => clock });

    expect(calledWith(handle)).toEqual([first.eventId]);
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: first.eventId,
      sent_event_id: first.eventId,
      in_flight_since: null,
    });
  });

  it('メッセージ全体の残り時間が 5 秒を下回ったら、ハンドラを呼ばず、失敗に数えず、確定位置を進めずに処理中を解く', async () => {
    quiet();
    const s = setup();
    s.startCursor('alpha');
    const first = s.addPostEvent(s.author);
    const second = s.addPostEvent(s.author);
    let clock = NOW;
    const handle = vi.fn<Handle>(async () => {
      clock += 26_000;
    });

    await process(s, PluginRegistry.build([pluginOf('alpha', handle)]), [
      messageOf('alpha', [first.eventId, second.eventId]),
    ], { now: () => clock });

    expect(calledWith(handle)).toEqual([first.eventId]);
    expect(s.events.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_event_id: first.eventId,
      sent_event_id: first.eventId,
      in_flight_since: null,
      consecutive_failures: 0,
    });
  });

  it('壊れたメッセージと、登録の無いハンドラ宛てのメッセージは、例外にせず ack する', async () => {
    quiet();
    const s = setup();
    const unknown = messageOf('missing', ['e1']);

    const { acks } = await process(s, PluginRegistry.empty, [{ type: 'iori-plugin-event', pluginId: 1 }, unknown]);

    expect(acks[0]).toHaveBeenCalledOnce();
    expect(acks[1]).toHaveBeenCalledOnce();
  });
});
