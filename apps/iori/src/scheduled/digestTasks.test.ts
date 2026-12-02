import { Result } from '@iwasa-kosui/result';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMastodonSeed, SEED_ORIGIN } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { PostId } from '../domain/post/postId.ts';
import { CreateDailyDigestUseCase } from '../useCase/createDailyDigest.ts';
import {
  createDailyDigestTask,
  createDailyDigestTaskFrom,
  removeExpiredDigestXPostsTask,
  removeExpiredDigestXPostsTaskFrom,
} from './digestTasks.ts';
import type { ScheduledTaskContext } from './scheduledTasks.ts';

const DAY = 24 * 60 * 60 * 1000;
const SCHEDULED_TIME = new Date(Date.UTC(2026, 10, 4, 21, 30));

const addSubscription = (
  fixture: ReturnType<typeof createSqliteD1Fixture>,
  userId: string,
  options: { enabled?: boolean; deliveryHour: number; timeZone?: string },
) =>
  fixture.sqlite.prepare(
    'INSERT INTO digest_subscriptions(userId,enabled,deliveryHour,timeZone,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
  ).run(userId, options.enabled === false ? 0 : 1, options.deliveryHour, options.timeZone ?? null, 1_000, 1_000);

const setup = (env: Record<string, unknown> = {}) => {
  const fixture = createSqliteD1Fixture();
  const seed = createMastodonSeed(fixture);
  const me = seed.addLocalActor('kosui', undefined, 'admin');
  addSubscription(fixture, me.userId, { deliveryHour: 21 });
  const context = {
    env: { DB: fixture.binding, ORIGIN: SEED_ORIGIN, ...env },
    scheduledTime: SCHEDULED_TIME,
    waitUntil: () => undefined,
  } as unknown as ScheduledTaskContext;
  const addDigestWithXPosts = (createdAt: number) => {
    const digestId = seed.uuid();
    const xPostsPostId = PostId.generate();
    fixture.sqlite.prepare(
      'INSERT INTO digests(digestId,userId,digestDate,postId,xPostsPostId,createdAt,trigger,topicKey) VALUES (?,?,?,?,?,?,?,?)',
    ).run(digestId, me.userId, '2026-11-01', PostId.generate(), xPostsPostId, createdAt, 'scheduled', 'summary');
    return { digestId, xPostsPostId };
  };
  const xPostsPostIds = () =>
    fixture.sqlite.prepare('SELECT xPostsPostId FROM digests ORDER BY digestId').all() as Array<
      { xPostsPostId: string | null }
    >;
  return { fixture, context, addDigestWithXPosts, xPostsPostIds };
};

afterEach(() => vi.restoreAllMocks());

describe('bot が無効なとき', () => {
  it('毎日の digest の生成も、期限切れの X 投稿の削除も、警告を出して何もしない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const t = setup({ IORI_AI_AGENT_BOT: undefined });
    t.addDigestWithXPosts(Date.now() - 30 * DAY);

    await createDailyDigestTask.run(t.context);
    await removeExpiredDigestXPostsTask.run(t.context);

    expect(warn).toHaveBeenCalledTimes(2);
    expect(t.xPostsPostIds().map((row) => row.xPostsPostId)).not.toContain(null);
    expect(t.fixture.sqlite.prepare('SELECT count(*) AS n FROM digests').get()).toEqual({ n: 1 });
  });
});

describe('createDailyDigestTaskFrom', () => {
  const idleSending = async () => ({
    dmSender: {
      sendSummary: async () => Result.err('unused'),
      sendReply: async () => Result.err('unused'),
    },
    deletePost: async () => Result.ok(undefined),
  });

  const setupSubscribers = (env: Record<string, unknown> = {}) => {
    const fixture = createSqliteD1Fixture();
    const seed = createMastodonSeed(fixture);
    const users = {
      first: seed.addLocalActor('first'),
      second: seed.addLocalActor('second'),
      third: seed.addLocalActor('third'),
      fourth: seed.addLocalActor('fourth'),
    };
    const context = {
      env: { DB: fixture.binding, ORIGIN: SEED_ORIGIN, ...env },
      scheduledTime: SCHEDULED_TIME,
      waitUntil: () => undefined,
    } as unknown as ScheduledTaskContext;
    const run = vi.fn(async (_input: { userId: string; trigger: string }): Promise<unknown> => Result.ok({}));
    vi.spyOn(CreateDailyDigestUseCase, 'create').mockReturnValue({ run } as never);
    return { fixture, users, context, run };
  };

  it('配信の時刻の人がいないときは、送信の準備をしない', async () => {
    const t = setupSubscribers();
    addSubscription(t.fixture, t.users.first.userId, { deliveryHour: 7, timeZone: 'Asia/Tokyo' });
    addSubscription(t.fixture, t.users.second.userId, { deliveryHour: 6, timeZone: 'Asia/Tokyo', enabled: false });
    const resolveSending = vi.fn(idleSending);

    await createDailyDigestTaskFrom(resolveSending).run(t.context);

    expect(resolveSending).not.toHaveBeenCalled();
    expect(t.run).not.toHaveBeenCalled();
  });

  it('現在の時が配信の時刻と一致する有効な購読の人にだけ、購読のタイムゾーンで送る', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setupSubscribers();
    addSubscription(t.fixture, t.users.first.userId, { deliveryHour: 6, timeZone: 'Asia/Tokyo' });
    addSubscription(t.fixture, t.users.second.userId, { deliveryHour: 7, timeZone: 'Asia/Tokyo' });
    addSubscription(t.fixture, t.users.third.userId, { deliveryHour: 6, timeZone: 'Asia/Tokyo', enabled: false });
    addSubscription(t.fixture, t.users.fourth.userId, { deliveryHour: 21, timeZone: 'UTC' });

    await createDailyDigestTaskFrom(idleSending).run(t.context);

    expect(t.run.mock.calls.map(([input]) => input)).toEqual([
      { userId: t.users.first.userId, trigger: 'scheduled' },
      { userId: t.users.fourth.userId, trigger: 'scheduled' },
    ]);
    expect(info).toHaveBeenCalledWith('iori digest: delivery started.', { due: 2 });
    expect(info).toHaveBeenCalledWith('iori digest: delivery finished.', { due: 2, processed: 2, created: 2 });
  });

  it('タイムゾーンを持たない購読は、インスタンスのタイムゾーンで判定する', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setupSubscribers({ DEFAULT_TIME_ZONE: 'Asia/Tokyo' });
    addSubscription(t.fixture, t.users.first.userId, { deliveryHour: 6 });
    addSubscription(t.fixture, t.users.second.userId, { deliveryHour: 21 });

    await createDailyDigestTaskFrom(idleSending).run(t.context);

    expect(t.run.mock.calls.map(([input]) => input.userId)).toEqual([t.users.first.userId]);
  });

  it('1人目が例外を投げても、Err を返しても、警告を出して次の人に送り、対象の人数と処理した人数をログに出す', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const t = setupSubscribers();
    for (const user of [t.users.first, t.users.second, t.users.third]) {
      addSubscription(t.fixture, user.userId, { deliveryHour: 21 });
    }
    t.run.mockImplementationOnce(async () => {
      throw new Error('boom');
    });
    t.run.mockImplementationOnce(async () => Result.err({ message: 'no material' }));

    await expect(createDailyDigestTaskFrom(idleSending).run(t.context)).resolves.toBeUndefined();

    expect(t.run.mock.calls.map(([input]) => input.userId)).toEqual([
      t.users.first.userId,
      t.users.second.userId,
      t.users.third.userId,
    ]);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(info).toHaveBeenCalledWith('iori digest: delivery started.', { due: 3 });
    expect(info).toHaveBeenCalledWith('iori digest: delivery finished.', { due: 3, processed: 3, created: 1 });
  });
});

describe('removeExpiredDigestXPostsTask', () => {
  it('保存期間を過ぎた digest の X 投稿の返信を削除し、保存期間内のものは残す', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup();
    const expired = t.addDigestWithXPosts(Date.now() - 30 * DAY);
    const recent = t.addDigestWithXPosts(Date.now() - DAY);
    const deletePost = vi.fn(async () => Result.ok(undefined));
    const task = removeExpiredDigestXPostsTaskFrom(async () => ({
      dmSender: {
        sendSummary: async () => Result.err('unused'),
        sendReply: async () => Result.err('unused'),
      },
      deletePost,
    }));

    await task.run(t.context);

    expect(deletePost).toHaveBeenCalledExactlyOnceWith(expired.xPostsPostId);
    expect(
      t.fixture.sqlite.prepare('SELECT digestId, xPostsPostId FROM digests ORDER BY digestId').all(),
    ).toEqual(
      [
        { digestId: expired.digestId, xPostsPostId: null },
        { digestId: recent.digestId, xPostsPostId: recent.xPostsPostId },
      ].sort((a, b) => (a.digestId < b.digestId ? -1 : 1)),
    );
  });
});
