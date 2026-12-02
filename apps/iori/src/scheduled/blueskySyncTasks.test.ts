import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserId } from '../domain/user/userId.ts';
import type { BlueskyAccountConfig } from '../runtime/blueskyCredential.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { type BlueskySyncDeps, createEnqueueBlueskySyncTask, processBlueskySyncMessages } from './blueskySyncTasks.ts';
import type { ScheduledTaskContext } from './scheduledTasks.ts';

afterEach(() => vi.restoreAllMocks());

const VALID_KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const ENABLED = { IORI_BLUESKY_TIMELINE: 'enabled', BLUESKY_CREDENTIAL_KEY: VALID_KEY };
const SCHEDULED = Date.UTC(2026, 0, 1, 0, 0, 0);
const userIdOf = (index: number): UserId =>
  UserId.orThrow(`00000000-0000-4000-8000-${String(index).padStart(12, '0')}`);
const accountOf = (userId: UserId): BlueskyAccountConfig => ({ userId, credentialKey: VALID_KEY });
const accountsOf = (count: number) => Array.from({ length: count }, (_, index) => accountOf(userIdOf(index + 1)));

describe('enqueueBlueskySyncTask', () => {
  const setup = (env: Partial<IoriWorkerEnv>, accounts: readonly BlueskyAccountConfig[]) => {
    const sendBatch = vi.fn(async (_messages: Iterable<{ body: unknown; contentType?: string }>) => undefined);
    const context: ScheduledTaskContext = {
      env: { FEDIFY_QUEUE: { sendBatch }, ...env } as never,
      scheduledTime: new Date(SCHEDULED),
      waitUntil: () => undefined,
    };
    const listAccounts = vi.fn(async () => accounts);
    return { sendBatch, context, listAccounts, task: createEnqueueBlueskySyncTask(listAccounts) };
  };

  it.each([
    [0, []],
    [1, [1]],
    [10, [10]],
    [11, [10, 1]],
    [25, [10, 10, 5]],
  ])('%i 人のとき、最大 10 人ずつのメッセージを 1 回の sendBatch で送る', async (count, sizes) => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const accounts = accountsOf(count);
    const t = setup(ENABLED, accounts);

    await t.task.run(t.context);

    if (count === 0) {
      expect(t.sendBatch).not.toHaveBeenCalled();
      expect(info).not.toHaveBeenCalled();
      return;
    }
    expect(t.sendBatch).toHaveBeenCalledOnce();
    const sent = [...t.sendBatch.mock.calls[0]![0]];
    expect(sent.map((message) => (message.body as { userIds: string[] }).userIds.length)).toEqual(sizes);
    expect(sent.flatMap((message) => (message.body as { userIds: string[] }).userIds)).toEqual(
      accounts.map((account) => account.userId),
    );
    expect(sent[0]!.body).toMatchObject({ type: 'iori-bluesky-sync', scheduledTime: SCHEDULED });
    expect(info).toHaveBeenCalledWith('iori bluesky sync enqueued.', { messages: sizes.length, users: count });
  });

  it('メッセージが 100 件を超えるときは、100 件ずつ sendBatch に分ける', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup(ENABLED, accountsOf(1005));

    await t.task.run(t.context);

    expect(t.sendBatch.mock.calls.map(([messages]) => [...messages].length)).toEqual([100, 1]);
  });

  it.each([
    [{}],
    [{ IORI_BLUESKY_TIMELINE: 'disabled', BLUESKY_CREDENTIAL_KEY: VALID_KEY }],
    [{ IORI_BLUESKY_TIMELINE: 'enabled' }],
  ])('無効な設定 %j のときは、ユーザーを調べず、何も送らない', async (env) => {
    const t = setup(env, accountsOf(3));

    await t.task.run(t.context);

    expect(t.listAccounts).not.toHaveBeenCalled();
    expect(t.sendBatch).not.toHaveBeenCalled();
  });

  it('listAccounts が返さないユーザー（切り替え中）は送らない', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup(ENABLED, [accountOf(userIdOf(1)), accountOf(userIdOf(3))]);

    await t.task.run(t.context);

    const sent = [...t.sendBatch.mock.calls[0]![0]];
    expect(sent.flatMap((message) => (message.body as { userIds: string[] }).userIds)).toEqual([
      userIdOf(1),
      userIdOf(3),
    ]);
  });
});

describe('processBlueskySyncMessages', () => {
  const ALICE = userIdOf(1);
  const BOB = userIdOf(2);
  const CAROL = userIdOf(3);

  const setup = (overrides: Partial<BlueskySyncDeps> & { active?: readonly BlueskyAccountConfig[] } = {}) => {
    const calls: string[] = [];
    const step = (label: string, failFor?: UserId) => ({
      label,
      run: async (_env: IoriWorkerEnv, account: BlueskyAccountConfig) => {
        calls.push(`${label}:${account.userId}`);
        if (account.userId === failFor) throw new Error(`${label} boom`);
      },
    });
    const deps: BlueskySyncDeps = {
      listAccounts: async () => overrides.active ?? [accountOf(ALICE), accountOf(BOB), accountOf(CAROL)],
      steps: overrides.steps ?? [step('timeline'), step('notifications'), step('chatPush')],
      now: () => SCHEDULED + 60_000,
    };
    return { calls, deps, step };
  };
  const messageOf = (userIds: UserId[], scheduledTime = SCHEDULED) => ({
    body: { type: 'iori-bluesky-sync', userIds, scheduledTime },
    ack: vi.fn(),
  });

  it('ユーザーごとに timeline、notifications、chat push の順に処理し、ack する', async () => {
    const t = setup();
    const message = messageOf([ALICE, BOB]);

    await processBlueskySyncMessages({ ...ENABLED } as never, [message], t.deps);

    expect(t.calls).toEqual([
      `timeline:${ALICE}`,
      `notifications:${ALICE}`,
      `chatPush:${ALICE}`,
      `timeline:${BOB}`,
      `notifications:${BOB}`,
      `chatPush:${BOB}`,
    ]);
    expect(message.ack).toHaveBeenCalledOnce();
  });

  it('scheduledTime が 5 分より古いメッセージは、処理せずに ack して info に出す', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup();
    const message = messageOf([ALICE]);

    await processBlueskySyncMessages(ENABLED as never, [message], { ...t.deps, now: () => SCHEDULED + 5 * 60_000 + 1 });

    expect(t.calls).toEqual([]);
    expect(message.ack).toHaveBeenCalledOnce();
    expect(info).toHaveBeenCalledWith('iori bluesky sync: stale message dropped.', {
      scheduledTime: SCHEDULED,
      users: 1,
    });
  });

  it('ちょうど 5 分前のメッセージは処理する', async () => {
    const t = setup();

    await processBlueskySyncMessages(ENABLED as never, [messageOf([ALICE])], {
      ...t.deps,
      now: () => SCHEDULED + 5 * 60_000,
    });

    expect(t.calls).toHaveLength(3);
  });

  it.each([
    [{}],
    [{ IORI_BLUESKY_TIMELINE: 'enabled' }],
  ])('無効な設定 %j のときは、ユーザーを調べず ack する', async (env) => {
    const t = setup();
    const listAccounts = vi.fn(t.deps.listAccounts);
    const message = messageOf([ALICE]);

    await processBlueskySyncMessages(env as never, [message], { ...t.deps, listAccounts });

    expect(listAccounts).not.toHaveBeenCalled();
    expect(t.calls).toEqual([]);
    expect(message.ack).toHaveBeenCalledOnce();
  });

  it('切り替え中や連携解除で一覧に無いユーザーは飛ばし、残りを処理する', async () => {
    const t = setup({ active: [accountOf(ALICE), accountOf(CAROL)] });
    const message = messageOf([ALICE, BOB, CAROL]);

    await processBlueskySyncMessages(ENABLED as never, [message], t.deps);

    expect(t.calls.filter((call) => call.startsWith('timeline:'))).toEqual([`timeline:${ALICE}`, `timeline:${CAROL}`]);
    expect(t.calls.some((call) => call.endsWith(BOB))).toBe(false);
    expect(message.ack).toHaveBeenCalledOnce();
  });

  it('1 人の 1 処理が例外で失敗しても、ほかの処理とほかのユーザーは止めない', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const t = setup();
    const { step } = t;
    const steps = [step('timeline', ALICE), step('notifications'), step('chatPush')];
    const message = messageOf([ALICE, BOB]);

    await processBlueskySyncMessages(ENABLED as never, [message], { ...t.deps, steps });

    expect(t.calls).toEqual([
      `timeline:${ALICE}`,
      `notifications:${ALICE}`,
      `chatPush:${ALICE}`,
      `timeline:${BOB}`,
      `notifications:${BOB}`,
      `chatPush:${BOB}`,
    ]);
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]![0]).toBe('iori timeline: failed for a user.');
    expect(error.mock.calls[0]![1]).toMatchObject({ userId: ALICE });
    expect(message.ack).toHaveBeenCalledOnce();
  });

  it('ユーザー一覧の取得が失敗しても、ack し、retry しない', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const t = setup();
    const message = { ...messageOf([ALICE]), retry: vi.fn() };

    await processBlueskySyncMessages(ENABLED as never, [message], {
      ...t.deps,
      listAccounts: async () => {
        throw new Error('D1_ERROR');
      },
    });

    expect(message.ack).toHaveBeenCalledOnce();
    expect(message.retry).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnce();
  });

  it('形が正しくないメッセージは、処理せずに ack する', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const t = setup();
    const message = { body: { type: 'iori-bluesky-sync', userIds: [], scheduledTime: SCHEDULED }, ack: vi.fn() };

    await processBlueskySyncMessages(ENABLED as never, [message], t.deps);

    expect(t.calls).toEqual([]);
    expect(message.ack).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledOnce();
  });

  it('複数のメッセージを順に処理し、それぞれ ack する', async () => {
    const t = setup();
    const first = messageOf([ALICE]);
    const second = messageOf([BOB]);

    await processBlueskySyncMessages(ENABLED as never, [first, second], t.deps);

    expect(t.calls.filter((call) => call.startsWith('timeline:'))).toEqual([`timeline:${ALICE}`, `timeline:${BOB}`]);
    expect(first.ack).toHaveBeenCalledOnce();
    expect(second.ack).toHaveBeenCalledOnce();
  });
});
