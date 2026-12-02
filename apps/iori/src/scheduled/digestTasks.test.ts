import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMastodonSeed } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { PostId } from '../domain/post/postId.ts';
import { createDailyDigestTask, createDailyDigestTaskFrom } from './digestTasks.ts';
import type { ScheduledTaskContext } from './scheduledTasks.ts';

const setup = (env: Record<string, unknown> = {}) => {
  const fixture = createSqliteD1Fixture();
  const seed = createMastodonSeed(fixture);
  const me = seed.addLocalActor('kosui', undefined, 'admin');
  const context = {
    env: { DB: fixture.binding, ...env },
    scheduledTime: new Date(),
    waitUntil: () => undefined,
  } as unknown as ScheduledTaskContext;
  const addDigest = (createdAt: number) =>
    fixture.sqlite.prepare(
      'INSERT INTO digests(digestId,userId,digestDate,postId,createdAt,trigger,topicKey) VALUES (?,?,?,?,?,?,?)',
    ).run(seed.uuid(), me.userId, '2026-11-01', PostId.generate(), createdAt, 'scheduled', 'summary');
  return { fixture, context, addDigest };
};

afterEach(() => vi.restoreAllMocks());

describe('bot が無効なとき', () => {
  it('毎日の digest の生成は、警告を出して何もしない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const t = setup({ IORI_AI_AGENT_BOT: undefined });
    t.addDigest(Date.now());

    await createDailyDigestTask.run(t.context);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(t.fixture.sqlite.prepare('SELECT count(*) AS n FROM digests').get()).toEqual({ n: 1 });
  });
});

describe('createDailyDigestTaskFrom', () => {
  it('管理者がいないときは、警告を出して送信の準備もしない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fixture = createSqliteD1Fixture();
    createMastodonSeed(fixture).addLocalActor('member');
    const resolveSending = vi.fn(async () => undefined);

    await createDailyDigestTaskFrom(resolveSending).run({
      env: { DB: fixture.binding },
      scheduledTime: new Date(),
      waitUntil: () => undefined,
    } as unknown as ScheduledTaskContext);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(resolveSending).not.toHaveBeenCalled();
  });
});
