import type { D1Database } from '@cloudflare/workers-types';
import {
  definePlugin,
  type PluginInboxActivityType,
  type PluginInboxContext,
  type PluginInboxHandler,
} from '@iwasa-kosui/iori-plugin-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import z from 'zod/v4';

import { createMastodonSeed } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { createPluginScheduledProcessPorts } from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { createPluginContextFactory } from './pluginContext.ts';
import { PluginInboxMessage } from './pluginInboxMessage.ts';
import {
  PLUGIN_INBOX_STALE_AFTER_MS,
  type PluginInboxDeps,
  processPluginInboxMessages,
} from './pluginInboxProcessor.ts';
import { PluginRegistry } from './pluginRegistry.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
  vi.restoreAllMocks();
});

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const HOUR = 60 * 60 * 1000;
const activity = { type: 'Create', id: 'https://remote.example/activities/1', object: { type: 'Note' } };

const ORIGIN = 'https://iori.example';

const contextWith = (fetchImpl: typeof fetch) => () =>
  createPluginContextFactory({
    fetcher: createSafeFetcher({ origin: ORIGIN, fetch: fetchImpl }),
    origin: ORIGIN,
    db: {} as unknown as D1Database,
  });

const handlerOf = (
  observe: PluginInboxHandler['observe'],
  types: PluginInboxHandler['types'] = ['Create'],
): PluginInboxHandler => ({
  name: 'observe-posts',
  types,
  observe,
});

const pluginOf = (
  id: string,
  observe: PluginInboxHandler['observe'],
  scope: 'actor' | 'instance' = 'actor',
  types: PluginInboxHandler['types'] = ['Create'],
) =>
  definePlugin({
    id,
    apiVersion: '^0.1.0',
    scope,
    extensions: { activityPub: { inbox: [handlerOf(observe, types)] } },
  });

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const insertInstallation = (
    pluginId: string,
    columns: Readonly<{ enabled?: boolean; failures?: number; suspendedUntil?: number; settings?: string }> = {},
  ) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until, settings) VALUES (?, ?, 0, ?, ?, ?)',
    ).run(
      pluginId,
      columns.enabled === false ? 0 : 1,
      columns.failures ?? 0,
      columns.suspendedUntil ?? null,
      columns.settings ?? '{}',
    );
  const enableForActor = (pluginId: string, actorId: string, enabled = true) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, updated_at) VALUES (?, ?, ?, 0)',
    ).run(pluginId, actorId, enabled ? 1 : 0);
  const installation = (pluginId: string) =>
    fixture.sqlite.prepare(
      'SELECT enabled, consecutive_failures, suspended_until FROM plugin_installations WHERE plugin_id = ?',
    ).get(pluginId) as { enabled: number; consecutive_failures: number; suspended_until: number | null } | undefined;
  return { fixture, seed, insertInstallation, enableForActor, installation };
};

const messageOf = (
  pluginId: string,
  options: Readonly<
    {
      actorId?: string;
      receivedAt?: number;
      activity?: Record<string, unknown>;
      activityType?: PluginInboxActivityType;
    }
  > = {},
) =>
  PluginInboxMessage.create({
    pluginId,
    handlerName: 'observe-posts',
    actorId: options.actorId as never,
    activityType: options.activityType ?? 'Create',
    activity: options.activity ?? activity,
    receivedAt: options.receivedAt ?? NOW,
  });

const process = async (
  s: ReturnType<typeof setup>,
  registry: PluginRegistry,
  bodies: readonly unknown[],
  overrides: Partial<PluginInboxDeps> = {},
) => {
  const acks = bodies.map(() => vi.fn());
  const logs = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };
  await processPluginInboxMessages(
    {} as IoriWorkerEnv,
    bodies.map((body, index) => ({ body, ack: acks[index]! })),
    {
      registry,
      createPorts: () => createPluginScheduledProcessPorts(s.fixture.db, {} as IoriWorkerEnv),
      createContext: contextWith(async () => new Response('ok')),
      createLogger: () => logs,
      now: () => NOW,
      timeoutMs: 30_000,
      ...overrides,
    },
  );
  return { acks };
};

const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return { warn, error };
};

describe('プラグインの inbox ハンドラを処理するコンシューマー', () => {
  it('observe に、受信した Activity と、プラグイン id・受信時刻・Activity の型・ログを渡し、連続の失敗の回数を 0 に戻す', async () => {
    quiet();
    const s = setup();
    s.insertInstallation('alpha', { failures: 4 });
    const observe = vi.fn<(activity: Readonly<Record<string, unknown>>, ctx: PluginInboxContext) => void>();
    const registry = PluginRegistry.build([pluginOf('alpha', observe, 'instance')]);

    const { acks } = await process(s, registry, [messageOf('alpha', { receivedAt: NOW - 30_000 })]);

    expect(observe).toHaveBeenCalledOnce();
    expect(observe.mock.calls[0]![0]).toEqual(activity);
    expect(observe.mock.calls[0]![1]).toMatchObject({
      plugin: { id: 'alpha' },
      activityType: 'Create',
      receivedAt: new Date(NOW - 30_000),
    });
    expect(observe.mock.calls[0]![1].actor).toBeUndefined();
    expect(s.installation('alpha')?.consecutive_failures).toBe(0);
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('Update を宣言したハンドラの observe に、Update のメッセージを Activity の型 Update で渡す', async () => {
    quiet();
    const s = setup();
    const observe = vi.fn<(activity: Readonly<Record<string, unknown>>, ctx: PluginInboxContext) => void>();
    const registry = PluginRegistry.build([pluginOf('alpha', observe, 'instance', ['Create', 'Update'])]);

    const { acks } = await process(s, registry, [messageOf('alpha', { activityType: 'Update' })]);

    expect(observe).toHaveBeenCalledOnce();
    expect(observe.mock.calls[0]![1].activityType).toBe('Update');
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it.each(['Follow', 'Accept', 'Reject', 'Undo', 'Block', 'Like', 'EmojiReact', 'Announce'] as const)(
    '%s を宣言したハンドラの observe の ctx.activityType に、メッセージの種類をそのまま渡す',
    async (type) => {
      quiet();
      const s = setup();
      const observe = vi.fn<(activity: Readonly<Record<string, unknown>>, ctx: PluginInboxContext) => void>();
      const registry = PluginRegistry.build([pluginOf('alpha', observe, 'instance', [type])]);

      const { acks } = await process(s, registry, [messageOf('alpha', { activityType: type })]);

      expect(observe).toHaveBeenCalledOnce();
      expect(observe.mock.calls[0]![1].activityType).toBe(type);
      expect(acks[0]).toHaveBeenCalledOnce();
    },
  );

  it('Create だけを宣言したハンドラ宛ての Update のメッセージを、observe を呼ばずに捨てて ack する', async () => {
    const { warn } = quiet();
    const s = setup();
    const observe = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', observe, 'instance')]);

    const { acks } = await process(s, registry, [messageOf('alpha', { activityType: 'Update' })]);

    expect(observe).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      'iori plugin inbox: message for an unregistered handler dropped.',
      expect.objectContaining({ pluginId: 'alpha' }),
    );
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('fetch を宣言したプラグインの observe に ctx.fetch を渡し、Queue のメッセージごとに呼び出しの回数を数え直す', async () => {
    quiet();
    const s = setup();
    const fetchImpl = vi.fn(async () => new Response('remote body'));
    const bodies: string[] = [];
    const plugin = definePlugin({
      id: 'alpha',
      apiVersion: '^0.1.0',
      scope: 'instance',
      capabilities: ['fetch'],
      extensions: {
        activityPub: {
          inbox: [handlerOf(async (_activity, ctx) => {
            for (let index = 0; index < 50; index++) {
              bodies.push(await (await ctx.fetch('https://remote.example/a')).text());
            }
          })],
        },
      },
    });
    s.insertInstallation('alpha');

    await process(s, PluginRegistry.build([plugin]), [messageOf('alpha'), messageOf('alpha')], {
      createContext: contextWith(fetchImpl as unknown as typeof fetch),
    });

    expect(bodies).toHaveLength(100);
    expect(bodies[0]).toBe('remote body');
    expect(s.installation('alpha')?.consecutive_failures).toBe(0);
  });

  it('fetch を宣言しないプラグインの ctx.fetch は、capability_missing で失敗して、失敗として数える', async () => {
    quiet();
    const s = setup();
    const fetchImpl = vi.fn();
    const registry = PluginRegistry.build([
      pluginOf('alpha', (_activity, ctx) => ctx.fetch('https://remote.example/a').then(() => undefined), 'instance'),
    ]);

    await process(s, registry, [messageOf('alpha')], {
      createContext: contextWith(fetchImpl as unknown as typeof fetch),
    });

    expect(s.installation('alpha')?.consecutive_failures).toBe(1);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('scope が actor のプラグインには、そのアクターの id とユーザー名を渡す', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    s.enableForActor('alpha', alice.actorId);
    const observe = vi.fn<(activity: Readonly<Record<string, unknown>>, ctx: PluginInboxContext) => void>();
    const registry = PluginRegistry.build([pluginOf('alpha', observe)]);

    await process(s, registry, [messageOf('alpha', { actorId: alice.actorId })]);

    expect(observe.mock.calls[0]![1].actor).toEqual({ id: alice.actorId, username: 'alice' });
  });

  it('observe が投げた例外を失敗として数えて記録し、ack する', async () => {
    const { error } = quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('alpha', () => Promise.reject(new Error('boom')), 'instance')]);

    const { acks } = await process(s, registry, [messageOf('alpha'), messageOf('alpha')]);

    expect(s.installation('alpha')).toEqual({ enabled: 1, consecutive_failures: 2, suspended_until: null });
    expect(error).toHaveBeenCalledWith(
      'iori plugin inbox handler failed.',
      expect.objectContaining({ pluginId: 'alpha', handlerName: 'observe-posts', error: 'boom' }),
    );
    acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
  });

  it('壁時計の上限を超えた observe を、失敗として数える', async () => {
    const { error } = quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('alpha', () => new Promise<void>(() => undefined), 'instance')]);

    const { acks } = await process(s, registry, [messageOf('alpha')], { timeoutMs: 10 });

    expect(s.installation('alpha')?.consecutive_failures).toBe(1);
    expect(error).toHaveBeenCalledWith(
      'iori plugin inbox handler failed.',
      expect.objectContaining({ error: 'timed out after 10 ms' }),
    );
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('10 回目の失敗でプラグインを 1 時間停止し、回数を 0 に戻す', async () => {
    quiet();
    const s = setup();
    s.insertInstallation('alpha', { failures: 9 });
    const registry = PluginRegistry.build([
      pluginOf('alpha', () => Promise.reject(new Error('last words')), 'instance'),
    ]);

    await process(s, registry, [messageOf('alpha')]);

    expect(s.installation('alpha')).toEqual({ enabled: 1, consecutive_failures: 0, suspended_until: NOW + HOUR });
  });

  it.each([
    [
      'インスタンスで無効にしたプラグイン',
      (s: ReturnType<typeof setup>) => s.insertInstallation('alpha', { enabled: false }),
    ],
    ['停止中のプラグイン', (s: ReturnType<typeof setup>) => s.insertInstallation('alpha', { suspendedUntil: NOW + 1 })],
  ])('%s の observe を呼ばずに ack する', async (_name, prepare) => {
    quiet();
    const s = setup();
    prepare(s);
    const observe = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', observe, 'instance')]);

    const { acks } = await process(s, registry, [messageOf('alpha')]);

    expect(observe).not.toHaveBeenCalled();
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('アクターが有効にしていない scope が actor のプラグインの observe を呼ばずに ack する', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    const bob = s.seed.addLocalActor('bob');
    s.enableForActor('alpha', bob.actorId, false);
    const observe = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', observe)]);

    const { acks } = await process(s, registry, [
      messageOf('alpha', { actorId: alice.actorId }),
      messageOf('alpha', { actorId: bob.actorId }),
    ]);

    expect(observe).not.toHaveBeenCalled();
    acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
  });

  it('保存した設定が宣言したスキーマを満たさないとき、observe を呼ばずに ack する', async () => {
    const { warn } = quiet();
    const s = setup();
    s.insertInstallation('alpha', { settings: '{"limit":"many"}' });
    const observe = vi.fn();
    const registry = PluginRegistry.build([
      definePlugin({
        id: 'alpha',
        apiVersion: '^0.1.0',
        scope: 'instance',
        settings: { instance: z.object({ limit: z.number().int().min(1).default(3) }) },
        extensions: { activityPub: { inbox: [handlerOf(observe)] } },
      }),
    ]);

    const { acks } = await process(s, registry, [messageOf('alpha')]);

    expect(observe).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      'iori plugin inbox: settings do not satisfy the schema, handler skipped.',
      expect.objectContaining({ pluginId: 'alpha', handlerName: 'observe-posts', kind: 'instance' }),
    );
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('受信から 1 時間より古いメッセージを、observe を呼ばずに捨てて ack し、ちょうど 1 時間のものは処理する', async () => {
    const { warn } = quiet();
    const s = setup();
    const observe = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', observe, 'instance')]);

    const { acks } = await process(s, registry, [
      messageOf('alpha', { receivedAt: NOW - PLUGIN_INBOX_STALE_AFTER_MS - 1 }),
      messageOf('alpha', { receivedAt: NOW - PLUGIN_INBOX_STALE_AFTER_MS }),
    ]);

    expect(observe).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      'iori plugin inbox: stale message dropped.',
      expect.objectContaining({ pluginId: 'alpha' }),
    );
    acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
  });

  it('不正なメッセージ・登録表に無いハンドラ・プラグインの scope に合わないメッセージを、observe を呼ばずに捨てて ack する', async () => {
    const { error } = quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    s.enableForActor('alpha', alice.actorId);
    const observe = vi.fn();
    const registry = PluginRegistry.build([
      pluginOf('alpha', observe),
      pluginOf('sitewide', observe, 'instance'),
    ]);

    const { acks } = await process(s, registry, [
      { type: 'iori-plugin-inbox', pluginId: 'alpha' },
      null,
      { ...messageOf('alpha', { actorId: alice.actorId }), handlerName: 'removed' },
      messageOf('gone', { actorId: alice.actorId }),
      messageOf('alpha'),
      messageOf('sitewide', { actorId: alice.actorId }),
    ]);

    expect(observe).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('iori plugin inbox: malformed message dropped.', expect.anything());
    expect(acks).toHaveLength(6);
    acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
  });
});
