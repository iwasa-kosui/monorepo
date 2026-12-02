import { RA, Result } from '@iwasa-kosui/result';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createMastodonSeed } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { RETIRED_FEED_SOURCE_KIND } from '../domain/feedSource/feedSource.ts';
import { EMBEDDING_DIMENSIONS } from '../domain/interestSource/embedding.ts';
import { float32ToBytes } from '../domain/interestSource/embeddingBytes.ts';
import { PostId } from '../domain/post/postId.ts';
import { createDailyDigestTask, createDailyDigestTaskFrom } from './digestTasks.ts';
import { collectFeedsTask } from './feedTasks.ts';
import {
  dispatchScheduled,
  type ScheduledTask,
  type ScheduledTaskContext,
  scheduledTasks,
  type ScheduledTaskTable,
} from './scheduledTasks.ts';

const mocks = vi.hoisted(() => ({ fetchText: vi.fn() }));

vi.mock('../adaptor/http/safeFetch.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adaptor/http/safeFetch.ts')>()),
  createSafeFetcher: () => ({ fetchText: mocks.fetchText }),
}));

const FEED_URL = 'https://zenn.dev/feed';
const COLLECT_TIME = Date.UTC(2026, 10, 4, 21, 0);
const DIGEST_TIME = Date.UTC(2026, 10, 4, 21, 0);
const FEED_SOURCE_ID = '00000000-0000-4000-8000-0000000000f1';

const rss = (title: string) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>feed</title><item><title>${title}</title><link>https://example.com/${title}</link><guid>guid-${title}</guid><description>desc ${title}</description><pubDate>Wed, 04 Nov 2026 20:50:00 GMT</pubDate></item></channel></rss>`;

const rssItems = (titles: ReadonlyArray<string>) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>feed</title>${
    titles.map((title) =>
      `<item><title>${title}</title><link>https://example.com/${title}</link><guid>guid-${title}</guid><description>desc ${title}</description><pubDate>Wed, 04 Nov 2026 20:50:00 GMT</pubDate></item>`
    ).join('')
  }</channel></rss>`;

const HOURLY_CRON = '0 * * * *';

const FEED_TASK_NAMES = ['collectFeeds', 'syncOwnInterestSources', 'embedOwnInterestSources'];

const hourlyFeedAndDigestTable = (): ScheduledTaskTable => {
  const registered = scheduledTasks[HOURLY_CRON]!;
  const digest = registered.find((task) => task.name === createDailyDigestTask.name)!;
  const sendingDigest = createDailyDigestTaskFrom(async () => ({
    dmSender: {
      sendSummary: async () => Result.ok(PostId.generate()),
      sendReply: async () => Result.ok(PostId.generate()),
    },
    deletePost: async () => Result.ok(undefined),
  }));
  return {
    [HOURLY_CRON]: [
      ...registered.filter((task): task is ScheduledTask => FEED_TASK_NAMES.includes(task.name)),
      { ...sendingDigest, after: digest.after },
    ],
  };
};

const basis = (index: number) => Array.from({ length: EMBEDDING_DIMENSIONS }, (_, i) => (i === index ? 1 : 0));

const setup = (options: { ai?: 'working' | 'failing' | 'none'; feedBody?: string } = {}) => {
  const order: string[] = [];
  const fixture = createSqliteD1Fixture();
  const { sqlite, binding } = fixture;
  sqlite.prepare('INSERT INTO feed_sources(feedSourceId,kind,url,title,enabled,createdAt) VALUES (?,?,?,?,?,?)')
    .run('00000000-0000-4000-8000-000000000f00', 'rss', FEED_URL, 'Zenn トレンド', 1, 1_000);
  mocks.fetchText.mockImplementation(async (url: string) => {
    order.push(`fetch:${url}`);
    if (url !== FEED_URL) return RA.err({ type: 'SafeFetchError', reason: 'network', message: 'no network in tests' });
    return RA.ok({
      status: 200,
      body: options.feedBody ?? rss('fresh'),
      etag: null,
      lastModified: null,
      finalUrl: url,
      contentType: 'application/rss+xml',
    });
  });
  const run = vi.fn(async (_model: string, inputs: Record<string, unknown>) => {
    if ('messages' in inputs) return { response: 'summary' };
    order.push('embed');
    if (options.ai === 'failing') throw new Error('unavailable');
    return { data: (inputs['text'] as string[]).map(() => basis(0)) };
  });
  const env = { DB: binding, ORIGIN: 'https://iori.example.com', AI: options.ai === 'none' ? undefined : { run } };
  const context = (scheduledTime: number) =>
    ({ env, scheduledTime: new Date(scheduledTime), waitUntil: () => undefined }) as unknown as ScheduledTaskContext;
  const addPendingEntry = () => {
    sqlite.prepare('INSERT INTO feed_sources(feedSourceId,kind,url,title,enabled,createdAt) VALUES (?,?,?,?,?,?)')
      .run(FEED_SOURCE_ID, 'rss', 'https://feeds.example/old', 'old', 0, 1_000);
    sqlite.prepare(
      'INSERT INTO feed_entries(feedEntryId,feedSourceId,guid,url,title,description,fetchedAt) VALUES (?,?,?,?,?,?,?)',
    ).run(
      '00000000-0000-4000-8000-000000000001',
      FEED_SOURCE_ID,
      'old',
      'https://example.com/old',
      'old',
      'd',
      COLLECT_TIME - 3_600_000,
    );
  };
  const embeddedTitles = () =>
    (sqlite.prepare('SELECT title FROM feed_entries WHERE embeddedAt IS NOT NULL ORDER BY title').all() as Array<
      { title: string }
    >).map((row) => row.title);
  return { fixture, order, run, env, context, addPendingEntry, embeddedTitles };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(COLLECT_TIME);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  mocks.fetchText.mockReset();
});

describe('collectFeedsTask', () => {
  it('記事を取得してから、取得したばかりの記事を同じ実行の中で埋め込み、両方のログを出す', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup();

    await collectFeedsTask.run(t.context(COLLECT_TIME));

    expect(t.order.indexOf('embed')).toBeGreaterThan(t.order.indexOf(`fetch:${FEED_URL}`));
    expect(t.embeddedTitles()).toEqual(['fresh']);
    expect(info).toHaveBeenCalledWith('iori feeds collected.', expect.objectContaining({ collected: 1 }));
    expect(info).toHaveBeenCalledWith('iori feed entries embedded.', { embedded: 1, skipped: 0, remaining: 0 });
  });

  it('前回までの未埋め込みの記事も埋め込む', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup();
    t.addPendingEntry();

    await collectFeedsTask.run(t.context(COLLECT_TIME));

    expect(t.embeddedTitles()).toEqual(['fresh', 'old']);
  });

  it('取得が失敗しても埋め込みを実行し、取得の失敗を投げる', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup();
    t.addPendingEntry();
    const failing = {
      ...t.fixture.binding,
      prepare: (sql: string) => {
        if (/from "feed_sources"/.test(sql)) throw new Error('feed sources unavailable');
        return t.fixture.binding.prepare(sql);
      },
    };
    const context = { ...t.context(COLLECT_TIME), env: { DB: failing, AI: { run: t.run } } };

    await expect(collectFeedsTask.run(context as unknown as ScheduledTaskContext)).rejects.toThrow(
      'feed sources unavailable',
    );

    expect(t.embeddedTitles()).toEqual(['old']);
  });

  it('廃止した種類の情報源を、取得せず lastError も書かずに飛ばす', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup();
    t.fixture.sqlite.prepare(
      'INSERT INTO feed_sources(feedSourceId,kind,url,title,enabled,createdAt) VALUES (?,?,?,?,?,?)',
    ).run('00000000-0000-4000-8000-0000000000f2', RETIRED_FEED_SOURCE_KIND, 'https://x.com/jack', '@jack', 1, 1_000);

    await collectFeedsTask.run(t.context(COLLECT_TIME));

    expect(mocks.fetchText.mock.calls.filter(([url]) => String(url).includes('x.com'))).toEqual([]);
    expect(
      t.fixture.sqlite.prepare('SELECT lastError, lastFetchedAt FROM feed_sources WHERE feedSourceId = ?').get(
        '00000000-0000-4000-8000-0000000000f2',
      ),
    ).toEqual({ lastError: null, lastFetchedAt: null });
  });

  it('埋め込みが失敗したら error ログを出し、取得は成功として投げない', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const t = setup({ ai: 'failing' });

    await expect(collectFeedsTask.run(t.context(COLLECT_TIME))).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith('iori feed entries: embedding failed.', { errorMessage: 'unavailable' });
    expect(info).toHaveBeenCalledWith('iori feeds collected.', expect.objectContaining({ collected: 1 }));
    expect(t.embeddedTitles()).toEqual([]);
  });

  it('毎時 0 分の実行で、21:00 に取得した記事が、同じ実行の中で、毎朝の生成のトピックの記事のおすすめに入る', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup({ feedBody: rssItems(['fresh1', 'fresh2', 'fresh3']) });
    const fetchNow = mocks.fetchText.getMockImplementation()!;
    mocks.fetchText.mockImplementation(async (url: string) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return fetchNow(url);
    });
    const seed = createMastodonSeed(t.fixture);
    const me = seed.addLocalActor('kosui', undefined, 'admin');
    t.fixture.sqlite.prepare(
      'INSERT INTO digest_subscriptions(userId,enabled,deliveryHour,timeZone,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    ).run(me.userId, 1, 6, 'Asia/Tokyo', 1, 1);
    t.fixture.sqlite.prepare(
      'INSERT INTO interest_sources(interestSourceId,userId,kind,ref,contentHash,weight,occurredAt,embedding,embeddedAt,deletedAt,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    ).run(
      seed.uuid(),
      me.userId,
      'kosui_post',
      'https://kosui.me/posts/a',
      'a'.repeat(64),
      1,
      COLLECT_TIME - 3_600_000,
      float32ToBytes(Float32Array.from(basis(0))),
      COLLECT_TIME,
      null,
      1,
      1,
    );
    t.fixture.sqlite.prepare(
      'INSERT INTO digest_topics(userId,topicKey,name,description,sortOrder,enabled,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?)',
    ).run(me.userId, 'genai', '生成 AI とエージェント', 'LLM、AI エージェント', 0, 1, 1, 1);

    await dispatchScheduled(HOURLY_CRON, hourlyFeedAndDigestTable(), t.context(DIGEST_TIME));

    const items = t.fixture.sqlite.prepare('SELECT title, score FROM digest_items').all() as Array<
      { title: string; score: number }
    >;
    expect(items.map((item) => item.title).sort()).toEqual(['fresh1', 'fresh2', 'fresh3']);
    expect(items[0]!.score).toBeCloseTo(1, 3);
    expect(
      t.fixture.sqlite.prepare('SELECT count(*) AS n FROM digest_topics WHERE embedding IS NOT NULL').get(),
    ).toEqual({ n: 1 });
  });

  it('毎時 0 分の実行は、UTC の時が 3 の倍数でないとき、収集・同期・埋め込みを何もしない', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup({ feedBody: rssItems(['fresh1']) });
    const seed = createMastodonSeed(t.fixture);
    const me = seed.addLocalActor('kosui', undefined, 'admin');
    t.fixture.sqlite.prepare(
      'INSERT INTO digest_subscriptions(userId,enabled,deliveryHour,timeZone,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    ).run(me.userId, 1, 6, 'Asia/Tokyo', 1, 1);
    seed.addLocalPost(me, COLLECT_TIME - 3_600_000, { content: '<p>hello</p>' });
    t.addPendingEntry();

    await dispatchScheduled(HOURLY_CRON, hourlyFeedAndDigestTable(), t.context(Date.UTC(2026, 10, 4, 22, 0)));

    expect(mocks.fetchText).not.toHaveBeenCalled();
    expect(t.run).not.toHaveBeenCalled();
    expect(t.embeddedTitles()).toEqual([]);
    expect(t.fixture.sqlite.prepare('SELECT count(*) AS n FROM feed_entries').get()).toEqual({ n: 1 });
    expect(t.fixture.sqlite.prepare('SELECT count(*) AS n FROM interest_sources').get()).toEqual({ n: 0 });
  });

  it('毎時 0 分の実行は、UTC の時が 3 の倍数のとき、収集・同期・埋め込みを行う', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const t = setup({ feedBody: rssItems(['fresh1']) });
    const seed = createMastodonSeed(t.fixture);
    const me = seed.addLocalActor('kosui', undefined, 'admin');
    t.fixture.sqlite.prepare(
      'INSERT INTO digest_subscriptions(userId,enabled,deliveryHour,timeZone,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    ).run(me.userId, 1, 6, 'Asia/Tokyo', 1, 1);
    seed.addLocalPost(me, COLLECT_TIME - 3_600_000, { content: '<p>hello</p>' });

    await dispatchScheduled(HOURLY_CRON, hourlyFeedAndDigestTable(), t.context(Date.UTC(2026, 10, 4, 18, 0)));

    expect(t.embeddedTitles()).toEqual(['fresh1']);
    expect(
      t.fixture.sqlite.prepare('SELECT count(*) AS n FROM interest_sources WHERE embeddedAt IS NOT NULL').get(),
    ).toEqual({ n: 1 });
  });
});
