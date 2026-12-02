import type { D1Database } from '@cloudflare/workers-types';
import {
  definePlugin,
  type PluginScheduledContext,
  type PluginScheduledSlot,
  type PluginScheduledTask,
} from '@iwasa-kosui/iori-plugin-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import z from 'zod/v4';

import { createAesGcmCipherFactory } from '../adaptor/crypto/aesGcmCipher.ts';
import { createMastodonSeed } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { pluginActorSecretAad } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import { createPluginContextFactory } from '../plugin/pluginContext.ts';
import { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { createPluginScheduledEnqueuePorts, createPluginScheduledProcessPorts } from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { PluginScheduledMessage } from './pluginScheduledMessage.ts';
import {
  createEnqueuePluginScheduledTask,
  type PluginScheduledDeps,
  processPluginScheduledMessages,
} from './pluginScheduledTasks.ts';
import type { ScheduledTaskContext } from './scheduledTasks.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
  vi.restoreAllMocks();
});

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const HOUR = 60 * 60 * 1000;
const ORIGIN = 'https://iori.example';

const contextWith = (fetchImpl: typeof fetch) => () =>
  createPluginContextFactory({
    fetcher: createSafeFetcher({ origin: ORIGIN, fetch: fetchImpl }),
    origin: ORIGIN,
    db: {} as unknown as D1Database,
  });

type NonDailyTask = Exclude<PluginScheduledTask, { slot: 'daily' }>;

const task = (overrides: Partial<NonDailyTask> & Pick<NonDailyTask, 'name'>): PluginScheduledTask => ({
  slot: 'everyMinute',
  run: () => undefined,
  ...overrides,
});

const dailyTask = (name: string, hour: number, perActor?: boolean): PluginScheduledTask => ({
  name,
  slot: 'daily',
  hour,
  ...(perActor === undefined ? {} : { perActor }),
  run: () => undefined,
});

const pluginOf = (
  id: string,
  scheduled: PluginScheduledTask[],
  scope: 'actor' | 'instance' = 'actor',
) => definePlugin({ id, apiVersion: '^0.1.0', scope, extensions: { scheduled } });

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const insertInstallation = (
    pluginId: string,
    columns: Readonly<{ enabled?: boolean; failures?: number; suspendedUntil?: number }> = {},
  ) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until) VALUES (?, ?, 0, ?, ?)',
    ).run(pluginId, columns.enabled === false ? 0 : 1, columns.failures ?? 0, columns.suspendedUntil ?? null);
  const enableForActor = (pluginId: string, actorId: string, enabled = true) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, updated_at) VALUES (?, ?, ?, 0)',
    ).run(pluginId, actorId, enabled ? 1 : 0);
  const installation = (pluginId: string) =>
    fixture.sqlite.prepare(
      'SELECT enabled, consecutive_failures, suspended_until FROM plugin_installations WHERE plugin_id = ?',
    ).get(pluginId) as { enabled: number; consecutive_failures: number; suspended_until: number | null } | undefined;
  const suspendedEvents = () =>
    fixture.sqlite.prepare('SELECT aggregateId, eventPayload FROM domain_events WHERE eventName = ?')
      .all('pluginInstallation.suspended');
  return { fixture, seed, insertInstallation, enableForActor, installation, suspendedEvents };
};

describe('プラグインの scheduled を配送するタスク', () => {
  const run = async (
    registry: PluginRegistry,
    s: ReturnType<typeof setup>,
    slot: PluginScheduledSlot = 'everyMinute',
    options: Readonly<{ scheduledTime?: number; defaultTimeZone?: string }> = {},
  ) => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const sendBatch = vi.fn(async (_messages: Iterable<{ body: unknown; contentType?: string }>) => undefined);
    const context: ScheduledTaskContext = {
      env: { FEDIFY_QUEUE: { sendBatch } } as never,
      scheduledTime: new Date(options.scheduledTime ?? NOW),
      waitUntil: () => undefined,
    };
    await createEnqueuePluginScheduledTask(
      slot,
      registry,
      () => createPluginScheduledEnqueuePorts(s.fixture.db, options.defaultTimeZone),
      () => NOW,
    ).run(context);
    return sendBatch.mock.calls.map(([messages]) => [...messages].map((message) => message.body as never));
  };

  const registryOf = () =>
    PluginRegistry.build([
      pluginOf('alpha', [
        task({ name: 'global' }),
        task({ name: 'each', perActor: true }),
        task({ name: 'slow', slot: 'every3Hours' }),
        task({ name: 'hourly-sync', slot: 'hourly' }),
        dailyTask('morning', 21),
      ]),
      pluginOf('beta', [task({ name: 'sitewide' })], 'instance'),
    ]);

  it('指定した枠の scheduled だけを、perActor ではないタスクは 1 通、perActor のタスクは有効にしたアクターごとに 1 通送る', async () => {
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    const bob = s.seed.addLocalActor('bob');
    const carol = s.seed.addLocalActor('carol');
    s.enableForActor('alpha', alice.actorId);
    s.enableForActor('alpha', bob.actorId);
    s.enableForActor('alpha', carol.actorId, false);
    s.enableForActor('beta', carol.actorId);

    const batches = await run(registryOf(), s);

    expect(batches).toHaveLength(1);
    const bodies = batches[0]!.map((body: PluginScheduledMessage) => ({ ...body }));
    expect(bodies.filter((body) => body.taskName === 'each').map((body) => body.actorId).sort())
      .toEqual([alice.actorId, bob.actorId].sort());
    expect(
      bodies.filter((body) => body.taskName !== 'each').map((body) => [body.pluginId, body.taskName, body.actorId]),
    )
      .toEqual([['alpha', 'global', undefined], ['beta', 'sitewide', undefined]]);
    expect(bodies.every((body) => body.type === 'iori-plugin-scheduled' && body.scheduledTime === NOW)).toBe(true);
    expect(bodies).toHaveLength(4);
  });

  it('every3Hours の枠では、every3Hours のタスクだけを送る', async () => {
    const s = setup();

    const batches = await run(registryOf(), s, 'every3Hours');

    expect(batches.flat().map((body: PluginScheduledMessage) => [body.pluginId, body.taskName]))
      .toEqual([['alpha', 'slow']]);
  });

  it('hourly の枠では hourly のタスクだけを送り、ほかの枠では hourly のタスクを送らない', async () => {
    const s = setup();

    const hourly = await run(registryOf(), s, 'hourly');
    const everyMinute = await run(registryOf(), s, 'everyMinute');
    const every3Hours = await run(registryOf(), s, 'every3Hours');

    expect(hourly.flat().map((body: PluginScheduledMessage) => body.taskName)).toEqual(['hourly-sync']);
    expect(everyMinute.flat().map((body: PluginScheduledMessage) => body.taskName)).not.toContain('hourly-sync');
    expect(every3Hours.flat().map((body: PluginScheduledMessage) => body.taskName)).not.toContain('hourly-sync');
  });

  describe('daily', () => {
    const names = (batches: readonly (readonly PluginScheduledMessage[])[]) =>
      batches.flat().map((body) => body.taskName);

    it.each([
      ['UTC', ['at-12']],
      ['Asia/Tokyo', ['at-21']],
    ])(
      'インスタンスのタイムゾーンが %s のとき、UTC の 12 時の配送で、現地の時が一致する daily だけを送る',
      async (timeZone, expected) => {
        const s = setup();
        const registry = PluginRegistry.build([
          pluginOf('alpha', [dailyTask('at-12', 12), dailyTask('at-21', 21), dailyTask('at-0', 0)]),
        ]);

        const batches = await run(registry, s, 'daily', { defaultTimeZone: timeZone });

        expect(names(batches)).toEqual(expected);
      },
    );

    it('保存したインスタンス設定のタイムゾーンを、既定のタイムゾーンより優先する', async () => {
      const s = setup();
      s.fixture.sqlite.prepare(
        'INSERT INTO instance_settings(id, site_name, site_description, about_text, time_zone, locale, updated_at) VALUES (1, \'iori\', \'\', \'\', \'Asia/Tokyo\', \'ja\', 0)',
      ).run();
      const registry = PluginRegistry.build([pluginOf('alpha', [dailyTask('at-12', 12), dailyTask('at-21', 21)])]);

      const batches = await run(registry, s, 'daily', { defaultTimeZone: 'UTC' });

      expect(names(batches)).toEqual(['at-21']);
    });

    it('現地の日付が UTC と違う時刻でも、現地の時で判定する', async () => {
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('alpha', [dailyTask('at-3', 3), dailyTask('at-18', 18)])]);

      const batches = await run(registry, s, 'daily', {
        defaultTimeZone: 'Asia/Tokyo',
        scheduledTime: Date.UTC(2026, 11, 2, 18, 0, 0),
      });

      expect(names(batches)).toEqual(['at-3']);
    });

    it('現地の時が 23 時から 0 時にまたぐ配送で、hour が 0 の daily を送る', async () => {
      const s = setup();
      const registry = PluginRegistry.build([
        pluginOf('alpha', [dailyTask('at-23', 23), dailyTask('at-0', 0), dailyTask('at-1', 1)]),
      ]);

      const batches = await run(registry, s, 'daily', {
        defaultTimeZone: 'UTC',
        scheduledTime: Date.UTC(2026, 11, 3, 0, 0, 0),
      });

      expect(names(batches)).toEqual(['at-0']);
    });

    it.each([
      ['通常の日', 'UTC', Date.UTC(2026, 11, 2, 0, 0, 0), 24],
      ['時が飛ぶ日', 'America/New_York', Date.UTC(2026, 2, 8, 5, 0, 0), 23],
      ['時が重なる日', 'America/New_York', Date.UTC(2026, 10, 1, 4, 0, 0), 25],
    ])(
      '%s（%s）の現地の 1 日に当たる毎時の配送を流すと、hour が 1 の daily と 2 の daily を、それぞれ 1 回だけ送る',
      async (_label, timeZone, startOfLocalDay, hoursInLocalDay) => {
        const s = setup();
        const registry = PluginRegistry.build([pluginOf('alpha', [dailyTask('at-1', 1), dailyTask('at-2', 2)])]);
        const sent: string[] = [];

        for (let index = 0; index < hoursInLocalDay; index++) {
          const batches = await run(registry, s, 'daily', {
            defaultTimeZone: timeZone,
            scheduledTime: startOfLocalDay + index * HOUR,
          });
          sent.push(...names(batches));
        }

        expect(sent.sort()).toEqual(['at-1', 'at-2']);
      },
    );

    it('perActor の daily は、判定した時に有効にしたアクターごとに送る', async () => {
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const carol = s.seed.addLocalActor('carol');
      s.enableForActor('alpha', alice.actorId);
      s.enableForActor('alpha', bob.actorId);
      s.enableForActor('alpha', carol.actorId, false);
      const registry = PluginRegistry.build([
        pluginOf('alpha', [dailyTask('each-21', 21, true), dailyTask('each-9', 9, true)]),
      ]);

      const batches = await run(registry, s, 'daily', { defaultTimeZone: 'Asia/Tokyo' });

      const bodies = batches.flat().map((body: PluginScheduledMessage) => ({ ...body }));
      expect(bodies.map((body) => body.taskName)).toEqual(['each-21', 'each-21']);
      expect(bodies.map((body) => body.actorId).sort()).toEqual([alice.actorId, bob.actorId].sort());
    });
  });

  it('インスタンスで無効にしたプラグインと、停止中のプラグインには送らず、停止の期限が過ぎたプラグインには送る', async () => {
    const s = setup();
    const registry = PluginRegistry.build([
      pluginOf('disabled', [task({ name: 'a' })]),
      pluginOf('suspended', [task({ name: 'a' })]),
      pluginOf('resumed', [task({ name: 'a' })]),
      pluginOf('fresh', [task({ name: 'a' })]),
    ]);
    s.insertInstallation('disabled', { enabled: false });
    s.insertInstallation('suspended', { suspendedUntil: NOW + 1 });
    s.insertInstallation('resumed', { suspendedUntil: NOW });

    const batches = await run(registry, s);

    expect(batches.flat().map((body: PluginScheduledMessage) => body.pluginId)).toEqual(['resumed', 'fresh']);
  });

  it('perActor のタスクは、有効にしたアクターがいなければ何も送らない', async () => {
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'each', perActor: true })])]);
    s.seed.addLocalActor('alice');

    expect(await run(registry, s)).toEqual([]);
  });

  it('メッセージは 100 件ずつの sendBatch に分ける', async () => {
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'each', perActor: true })])]);
    for (let index = 0; index < 205; index++) s.enableForActor('alpha', crypto.randomUUID());

    const batches = await run(registry, s);

    expect(batches.map((batch) => batch.length)).toEqual([100, 100, 5]);
  });

  it('その枠の scheduled を持つプラグインが無いときは、DB にも Queue にも触れない', async () => {
    const createPorts = vi.fn();
    const sendBatch = vi.fn();

    await createEnqueuePluginScheduledTask(
      'everyMinute',
      PluginRegistry.build([pluginOf('alpha', [task({ name: 'slow', slot: 'every3Hours' })])]),
      createPorts,
    ).run({ env: { FEDIFY_QUEUE: { sendBatch } } as never, scheduledTime: new Date(NOW), waitUntil: () => undefined });

    expect(createPorts).not.toHaveBeenCalled();
    expect(sendBatch).not.toHaveBeenCalled();
  });
});

describe('プラグインの scheduled を処理する consumer', () => {
  const messageOf = (
    pluginId: string,
    taskName: string,
    options: Readonly<{ actorId?: string; scheduledTime?: number }> = {},
  ) =>
    PluginScheduledMessage.create({
      pluginId,
      taskName,
      actorId: options.actorId as never,
      scheduledTime: options.scheduledTime ?? NOW,
    });

  const process = async (
    s: ReturnType<typeof setup>,
    registry: PluginRegistry,
    bodies: readonly unknown[],
    overrides: Partial<PluginScheduledDeps> = {},
  ) => {
    const acks = bodies.map(() => vi.fn());
    const logs = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };
    await processPluginScheduledMessages(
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
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    return vi.spyOn(console, 'error').mockImplementation(() => undefined);
  };

  it('成功したら run に、プラグイン id・scheduledTime・ログを渡し、連続の失敗の回数を 0 に戻す', async () => {
    quiet();
    const s = setup();
    s.insertInstallation('alpha', { failures: 4 });
    const run = vi.fn<(ctx: PluginScheduledContext) => void>();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'global', run })])]);

    const { acks } = await process(s, registry, [messageOf('alpha', 'global', { scheduledTime: NOW - 30_000 })]);

    expect(run).toHaveBeenCalledOnce();
    expect(run.mock.calls[0]![0]).toMatchObject({ plugin: { id: 'alpha' }, scheduledTime: NOW - 30_000 });
    expect(run.mock.calls[0]![0].actor).toBeUndefined();
    expect(s.installation('alpha')?.consecutive_failures).toBe(0);
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('fetch を宣言したプラグインのタスクに ctx.fetch を渡し、Queue のメッセージごとに呼び出しの回数を数え直す', async () => {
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
        scheduled: [task({
          name: 'global',
          run: async (ctx) => {
            for (let index = 0; index < 50; index++) {
              bodies.push(await (await ctx.fetch('https://remote.example/a')).text());
            }
          },
        })],
      },
    });
    s.insertInstallation('alpha');

    await process(
      s,
      PluginRegistry.build([plugin]),
      [messageOf('alpha', 'global'), messageOf('alpha', 'global')],
      { createContext: contextWith(fetchImpl as unknown as typeof fetch) },
    );

    expect(bodies).toHaveLength(100);
    expect(bodies[0]).toBe('remote body');
    expect(s.installation('alpha')?.consecutive_failures).toBe(0);
  });

  it('fetch を宣言しないプラグインの ctx.fetch は、capability_missing で失敗して、失敗として数える', async () => {
    quiet();
    const s = setup();
    const fetchImpl = vi.fn();
    const registry = PluginRegistry.build([
      pluginOf('alpha', [
        task({ name: 'global', run: (ctx) => ctx.fetch('https://remote.example/a').then(() => undefined) }),
      ]),
    ]);

    await process(s, registry, [messageOf('alpha', 'global')], {
      createContext: contextWith(fetchImpl as unknown as typeof fetch),
    });

    expect(s.installation('alpha')?.consecutive_failures).toBe(1);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('perActor のタスクには、そのアクターの id とユーザー名を渡す', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    s.enableForActor('alpha', alice.actorId);
    const run = vi.fn<(ctx: PluginScheduledContext) => void>();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'each', perActor: true, run })])]);

    await process(s, registry, [messageOf('alpha', 'each', { actorId: alice.actorId })]);

    expect(run.mock.calls[0]![0].actor).toEqual({ id: alice.actorId, username: 'alice' });
  });

  it('失敗したら回数を 1 増やし、行が無いプラグインには有効な行を作り、プラグイン id とタスク名つきでログに出す', async () => {
    const error = quiet();
    const s = setup();
    const registry = PluginRegistry.build([
      pluginOf('alpha', [task({ name: 'global', run: () => Promise.reject(new Error('boom')) })]),
    ]);

    const { acks } = await process(s, registry, [messageOf('alpha', 'global'), messageOf('alpha', 'global')]);

    expect(s.installation('alpha')).toEqual({ enabled: 1, consecutive_failures: 2, suspended_until: null });
    expect(error).toHaveBeenCalledWith(
      'iori plugin scheduled task failed.',
      expect.objectContaining({ pluginId: 'alpha', taskName: 'global', error: 'boom' }),
    );
    expect(acks[0]).toHaveBeenCalledOnce();
    expect(acks[1]).toHaveBeenCalledOnce();
  });

  it('既存の行の有効状態と設定を上書きしない', async () => {
    quiet();
    const s = setup();
    s.insertInstallation('alpha');
    s.fixture.sqlite.prepare('UPDATE plugin_installations SET settings = ?').run('{"region":"jp"}');
    const registry = PluginRegistry.build([pluginOf('alpha', [task({
      name: 'global',
      run: () => {
        throw new Error('x');
      },
    })])]);

    await process(s, registry, [messageOf('alpha', 'global')]);

    expect(s.fixture.sqlite.prepare('SELECT enabled, settings, consecutive_failures FROM plugin_installations').all())
      .toEqual([{ enabled: 1, settings: '{"region":"jp"}', consecutive_failures: 1 }]);
  });

  it('10 回目の失敗で停止の期限を 1 時間後にし、回数を 0 に戻し、停止のイベントを 1 件だけ残す', async () => {
    quiet();
    const s = setup();
    s.insertInstallation('alpha', { failures: 9 });
    const registry = PluginRegistry.build([
      pluginOf('alpha', [task({ name: 'global', run: () => Promise.reject(new Error('last words')) })]),
    ]);

    await process(s, registry, [messageOf('alpha', 'global')]);

    expect(s.installation('alpha')).toEqual({ enabled: 1, consecutive_failures: 0, suspended_until: NOW + HOUR });
    expect(s.suspendedEvents()).toEqual([
      {
        aggregateId: JSON.stringify('alpha'),
        eventPayload: JSON.stringify({ suspendedUntil: NOW + HOUR, lastError: 'last words' }),
      },
    ]);
  });

  it('9 回目までの失敗では停止せず、失敗のたびのカウンタの更新をドメインイベントにしない', async () => {
    quiet();
    const s = setup();
    s.insertInstallation('alpha', { failures: 7 });
    const registry = PluginRegistry.build([
      pluginOf('alpha', [task({ name: 'global', run: () => Promise.reject(new Error('x')) })]),
    ]);

    await process(s, registry, [messageOf('alpha', 'global'), messageOf('alpha', 'global')]);

    expect(s.installation('alpha')).toEqual({ enabled: 1, consecutive_failures: 9, suspended_until: null });
    expect(s.fixture.sqlite.prepare('SELECT * FROM domain_events').all()).toEqual([]);
  });

  it('壁時計の上限を超えた run を、失敗として数える', async () => {
    const error = quiet();
    const s = setup();
    const registry = PluginRegistry.build([
      pluginOf('alpha', [task({ name: 'global', run: () => new Promise<void>(() => undefined) })]),
    ]);

    const { acks } = await process(s, registry, [messageOf('alpha', 'global')], { timeoutMs: 10 });

    expect(s.installation('alpha')?.consecutive_failures).toBe(1);
    expect(error).toHaveBeenCalledWith(
      'iori plugin scheduled task failed.',
      expect.objectContaining({ error: 'timed out after 10 ms' }),
    );
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it.each([
    [
      'インスタンスで無効にしたプラグイン',
      (s: ReturnType<typeof setup>) => s.insertInstallation('alpha', { enabled: false }),
    ],
    ['停止中のプラグイン', (s: ReturnType<typeof setup>) => s.insertInstallation('alpha', { suspendedUntil: NOW + 1 })],
  ])('%s の run を呼ばずに ack する', async (_name, prepare) => {
    quiet();
    const s = setup();
    prepare(s);
    const run = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'global', run })])]);

    const { acks } = await process(s, registry, [messageOf('alpha', 'global')]);

    expect(run).not.toHaveBeenCalled();
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  it('アクターが有効にしていない perActor のタスクと、登録表に無いタスクの run を呼ばずに ack する', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    const bob = s.seed.addLocalActor('bob');
    s.enableForActor('alpha', bob.actorId, false);
    const run = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'each', perActor: true, run })])]);

    const { acks } = await process(s, registry, [
      messageOf('alpha', 'each', { actorId: alice.actorId }),
      messageOf('alpha', 'each', { actorId: bob.actorId }),
      messageOf('alpha', 'removed'),
      messageOf('gone', 'each', { actorId: alice.actorId }),
    ]);

    expect(run).not.toHaveBeenCalled();
    acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
  });

  describe('設定', () => {
    const settingsPluginOf = (run: (ctx: PluginScheduledContext) => void) =>
      definePlugin({
        id: 'alpha',
        apiVersion: '^0.1.0',
        scope: 'actor',
        settings: {
          instance: z.object({ region: z.enum(['jp', 'us']).default('jp'), limit: z.number().int().min(1).default(3) }),
          actor: z.object({ nickname: z.string().min(1).default('friend') }),
        },
        extensions: {
          scheduled: [
            { name: 'global', slot: 'everyMinute', run },
            { name: 'each', slot: 'everyMinute', perActor: true, run },
          ],
        },
      });
    const storeSettings = (s: ReturnType<typeof setup>, instance: string, actor?: { id: string; settings: string }) => {
      s.fixture.sqlite.prepare(
        'INSERT INTO plugin_installations(plugin_id, enabled, settings, updated_at) VALUES (?, 1, ?, 0)',
      ).run('alpha', instance);
      if (actor !== undefined) {
        s.fixture.sqlite.prepare(
          'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, settings, updated_at) VALUES (?, ?, 1, ?, 0)',
        ).run('alpha', actor.id, actor.settings);
      }
    };

    it('保存していない設定には、スキーマの既定値を埋めた値を渡し、保存済みの設定にはその値を渡す', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const run = vi.fn<(ctx: PluginScheduledContext) => void>();
      const registry = PluginRegistry.build([settingsPluginOf(run)]);
      s.enableForActor('alpha', alice.actorId);
      s.enableForActor('alpha', bob.actorId);
      s.fixture.sqlite.prepare(
        'UPDATE plugin_actor_settings SET settings = ? WHERE actor_id = ?',
      ).run('{"nickname":"bobby"}', bob.actorId);

      await process(s, registry, [
        messageOf('alpha', 'global'),
        messageOf('alpha', 'each', { actorId: alice.actorId }),
        messageOf('alpha', 'each', { actorId: bob.actorId }),
      ]);
      storeSettings(s, '{"region":"us","limit":9}');
      await process(s, registry, [messageOf('alpha', 'global')]);

      expect(run.mock.calls.map(([ctx]) => ctx.settings)).toEqual([
        { instance: { region: 'jp', limit: 3 } },
        { instance: { region: 'jp', limit: 3 }, actor: { nickname: 'friend' } },
        { instance: { region: 'jp', limit: 3 }, actor: { nickname: 'bobby' } },
        { instance: { region: 'us', limit: 9 } },
      ]);
    });

    it('保存済みのインスタンス設定がスキーマに通らないプラグインは、run を呼ばず、失敗にも数えず、ack する', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('alpha', alice.actorId);
      storeSettings(s, '{"limit":0}');
      const warn = vi.spyOn(console, 'warn');
      const run = vi.fn();
      const registry = PluginRegistry.build([settingsPluginOf(run)]);

      const { acks } = await process(s, registry, [
        messageOf('alpha', 'global'),
        messageOf('alpha', 'each', { actorId: alice.actorId }),
      ]);

      expect(run).not.toHaveBeenCalled();
      expect(s.installation('alpha')?.consecutive_failures).toBe(0);
      acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
      expect(warn.mock.calls.map(([, fields]) => fields)).toEqual([
        { pluginId: 'alpha', taskName: 'global', actorId: undefined, kind: 'instance' },
        { pluginId: 'alpha', taskName: 'each', actorId: alice.actorId, kind: 'instance' },
      ]);
      expect(JSON.stringify(warn.mock.calls)).not.toContain('limit');
    });

    it('保存済みのアクター設定がスキーマに通らないアクターだけ、perActor のタスクを呼ばない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.enableForActor('alpha', alice.actorId);
      s.enableForActor('alpha', bob.actorId);
      s.fixture.sqlite.prepare('UPDATE plugin_actor_settings SET settings = ? WHERE actor_id = ?').run(
        '{"nickname":""}',
        alice.actorId,
      );
      const warn = vi.spyOn(console, 'warn');
      const run = vi.fn<(ctx: PluginScheduledContext) => void>();
      const registry = PluginRegistry.build([settingsPluginOf(run)]);

      const { acks } = await process(s, registry, [
        messageOf('alpha', 'each', { actorId: alice.actorId }),
        messageOf('alpha', 'each', { actorId: bob.actorId }),
      ]);

      expect(run.mock.calls.map(([ctx]) => ctx.actor?.username)).toEqual(['bob']);
      acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
      expect(warn.mock.calls.map(([, fields]) => fields)).toEqual([
        { pluginId: 'alpha', taskName: 'each', actorId: alice.actorId, kind: 'actor' },
      ]);
      expect(JSON.stringify(warn.mock.calls)).not.toContain('nickname');
    });
  });

  it('perActor の指定と合わないメッセージの run を呼ばずに ack する', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    s.enableForActor('alpha', alice.actorId);
    const run = vi.fn();
    const registry = PluginRegistry.build([
      pluginOf('alpha', [task({ name: 'each', perActor: true, run }), task({ name: 'global', run })]),
    ]);

    const { acks } = await process(s, registry, [
      messageOf('alpha', 'each'),
      messageOf('alpha', 'global', { actorId: alice.actorId }),
    ]);

    expect(run).not.toHaveBeenCalled();
    acks.forEach((ack) => expect(ack).toHaveBeenCalledOnce());
  });

  it.each(
    [
      ['everyMinute', 60_000, true],
      ['everyMinute', 60_001, false],
      ['every3Hours', HOUR, true],
      ['every3Hours', HOUR + 1, false],
      ['hourly', 30 * 60 * 1000, true],
      ['hourly', 30 * 60 * 1000 + 1, false],
      ['daily', HOUR, true],
      ['daily', HOUR + 1, false],
    ] as const,
  )('%s のメッセージは、scheduledTime から %i ミリ秒たつと、処理するのは %s', async (slot, age, processed) => {
    quiet();
    const s = setup();
    const run = vi.fn();
    const registry = PluginRegistry.build([
      pluginOf('alpha', [slot === 'daily' ? { ...dailyTask('global', 0), run } : task({ name: 'global', slot, run })]),
    ]);

    const { acks } = await process(s, registry, [messageOf('alpha', 'global', { scheduledTime: NOW - age })]);

    expect(run).toHaveBeenCalledTimes(processed ? 1 : 0);
    expect(acks[0]).toHaveBeenCalledOnce();
  });

  describe('秘密値', () => {
    const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
    const secretsPluginOf = (run: (ctx: PluginScheduledContext) => void | Promise<void>) =>
      definePlugin({
        id: 'alpha',
        apiVersion: '^0.1.0',
        scope: 'actor',
        secrets: { instance: ['API_KEY'], actor: ['USER_TOKEN'] },
        extensions: {
          scheduled: [
            { name: 'global', slot: 'everyMinute', run },
            { name: 'each', slot: 'everyMinute', perActor: true, run },
          ],
        },
      });
    const readAll = async (ctx: PluginScheduledContext) => ({
      instance: await ctx.secrets.get('API_KEY' as never),
      actor: await ctx.secrets.get('USER_TOKEN' as never),
    });

    it('インスタンスの秘密値は全タスクで読め、アクターの秘密値は perActor のタスクでそのアクターの値だけ復号して読める', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const factory = createAesGcmCipherFactory({ key: KEY, aadOf: (aad) => aad })!;
      for (const [actor, value] of [[alice, 'alice-token'], [bob, 'bob-token']] as const) {
        const sealed = await factory(
          pluginActorSecretAad({ pluginId: 'alpha', actorId: actor.actorId, name: 'USER_TOKEN' }),
        ).encrypt(value);
        s.fixture.sqlite.prepare(
          'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, secrets, updated_at) VALUES (?, ?, 1, ?, 0)',
        ).run('alpha', actor.actorId, JSON.stringify({ USER_TOKEN: { ...sealed, keyVersion: 1 } }));
      }
      const seen: Array<Awaited<ReturnType<typeof readAll>>> = [];
      const registry = PluginRegistry.build([
        secretsPluginOf(async (ctx) => {
          seen.push(await readAll(ctx));
        }),
      ]);
      const env = { BLUESKY_CREDENTIAL_KEY: KEY, PLUGIN_ALPHA__API_KEY: 'instance-key' } as unknown as IoriWorkerEnv;

      await process(s, registry, [
        messageOf('alpha', 'global'),
        messageOf('alpha', 'each', { actorId: alice.actorId }),
        messageOf('alpha', 'each', { actorId: bob.actorId }),
      ], { createPorts: () => createPluginScheduledProcessPorts(s.fixture.db, env) });

      expect(seen).toEqual([
        { instance: 'instance-key', actor: undefined },
        { instance: 'instance-key', actor: 'alice-token' },
        { instance: 'instance-key', actor: 'bob-token' },
      ]);
    });
  });

  it('形が壊れたメッセージも、DB が失敗しても、必ず ack し、ほかのメッセージの処理を続ける', async () => {
    quiet();
    const s = setup();
    const run = vi.fn();
    const registry = PluginRegistry.build([pluginOf('alpha', [task({ name: 'global', run })])]);
    let calls = 0;

    const { acks } = await process(s, registry, [
      { type: 'iori-plugin-scheduled' },
      messageOf('alpha', 'global'),
      messageOf('alpha', 'global'),
    ], {
      createPorts: () => {
        calls += 1;
        if (calls === 1) throw new Error('d1 is down');
        return createPluginScheduledProcessPorts(s.fixture.db, {} as IoriWorkerEnv);
      },
    });

    expect(acks[0]).toHaveBeenCalledOnce();
    expect(acks[1]).toHaveBeenCalledOnce();
    expect(acks[2]).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledOnce();
  });
});
