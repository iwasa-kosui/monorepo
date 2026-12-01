import type { D1Database } from '@cloudflare/workers-types';
import { Result } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { createSqliteD1Fixture } from '../../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1Db } from '../../adaptor/d1/client.ts';
import { createD1FeedEntriesResolverByFeedSourceIdAndGuids } from '../../adaptor/d1/feedEntry/feedEntriesResolverByFeedSourceIdAndGuids.ts';
import { createD1FeedEntriesResolverByFetchedBefore } from '../../adaptor/d1/feedEntry/feedEntriesResolverByFetchedBefore.ts';
import { createD1FeedEntryBookmarkCountUpdatedStore } from '../../adaptor/d1/feedEntry/feedEntryBookmarkCountUpdatedStore.ts';
import { createD1FeedEntryCollectedStore } from '../../adaptor/d1/feedEntry/feedEntryCollectedStore.ts';
import { createD1FeedEntryExpiredStore } from '../../adaptor/d1/feedEntry/feedEntryExpiredStore.ts';
import { createD1FeedSourceFetchedStore } from '../../adaptor/d1/feedSource/feedSourceFetchedStore.ts';
import { createD1FeedSourceFetchFailedStore } from '../../adaptor/d1/feedSource/feedSourceFetchFailedStore.ts';
import { createD1FeedSourcesResolverByEnabled } from '../../adaptor/d1/feedSource/feedSourcesResolverByEnabled.ts';
import { domainEventsTable, feedEntriesTable, feedSourcesTable } from '../../adaptor/d1/schema.ts';
import type { SafeFetcher, SafeFetchError, SafeFetchResult } from '../../adaptor/http/safeFetch.ts';
import { FeedEntry } from '../../domain/feedEntry/feedEntry.ts';
import { RETIRED_FEED_SOURCE_KIND } from '../../domain/feedSource/feedSource.ts';
import { FeedSourceId } from '../../domain/feedSource/feedSourceId.ts';
import { Instant } from '../../domain/instant/instant.ts';
import { CollectFeedEntriesUseCase, X_USER_RETENTION_DAYS } from '../collectFeedEntries.ts';

const NOW = Instant.orThrow(Date.UTC(2026, 10, 8, 12));
const DAY = 24 * 60 * 60 * 1000;
const RSS_URL = 'https://example.com/feed.xml';
const RETIRED_URL = 'https://x.com/jack';
const EMPTY_RSS = '<rss version="2.0"><channel></channel></rss>';

const ok = (body: string): Result<SafeFetchResult, SafeFetchError> =>
  Result.ok({ status: 200, body, etag: null, lastModified: null, finalUrl: 'https://example.com/' });

const createSerializedDb = () => {
  const { binding } = createSqliteD1Fixture();
  let tail: Promise<unknown> = Promise.resolve();
  const serialized = {
    prepare: binding.prepare.bind(binding),
    batch: (statements: Parameters<D1Database['batch']>[0]) => {
      const run = tail.then(() => binding.batch(statements));
      tail = run.catch(() => undefined);
      return run;
    },
  };
  return createD1Db(serialized as unknown as D1Database);
};

const setup = (fetchText: SafeFetcher['fetchText']) => {
  const db = createSerializedDb();
  const collect = CollectFeedEntriesUseCase.create({
    feedSourcesResolverByEnabled: createD1FeedSourcesResolverByEnabled(db),
    feedEntriesResolverByFeedSourceIdAndGuids: createD1FeedEntriesResolverByFeedSourceIdAndGuids(db),
    feedEntriesResolverByFetchedBefore: createD1FeedEntriesResolverByFetchedBefore(db),
    feedSourceFetchedStore: createD1FeedSourceFetchedStore(db),
    feedSourceFetchFailedStore: createD1FeedSourceFetchFailedStore(db),
    feedEntryCollectedStore: createD1FeedEntryCollectedStore(db),
    feedEntryBookmarkCountUpdatedStore: createD1FeedEntryBookmarkCountUpdatedStore(db),
    feedEntryExpiredStore: createD1FeedEntryExpiredStore(db),
    safeFetcher: { fetchText },
    now: () => NOW,
  });
  const addSource = async (kind: string, url: string) => {
    const feedSourceId = randomUUID();
    await db.insert(feedSourcesTable).values({
      feedSourceId,
      kind,
      url,
      title: url,
      enabled: true,
      createdAt: new Date(NOW),
    });
    return FeedSourceId.orThrow(feedSourceId);
  };
  const addEntry = async (feedSourceId: FeedSourceId, guid: string, publishedAt: number) => {
    const collected = FeedEntry.collect({
      feedSourceId,
      guid,
      url: `https://example.com/${guid}`,
      title: `title-${guid}`,
      description: `description-${guid}`,
      publishedAt: Instant.orThrow(publishedAt),
      hatenaBookmarkCount: null,
    }, Instant.orThrow(publishedAt));
    if (!collected.ok) throw new Error('unexpected');
    await createD1FeedEntryCollectedStore(db).store(collected.val);
    return collected.val.aggregateState.feedEntryId;
  };
  return { db, collect, addSource, addEntry };
};

describe('CollectFeedEntriesUseCase の廃止した種類の情報源', () => {
  it('取得しに行かず、lastError にも書かない', async () => {
    const fetchText = vi.fn<SafeFetcher['fetchText']>(async () => ok(EMPTY_RSS));
    const { db, collect, addSource } = setup(fetchText);
    await addSource(RETIRED_FEED_SOURCE_KIND, RETIRED_URL);

    const result = await collect.run();

    expect(result.val).toEqual({ sources: 0, failed: 0, collected: 0, expired: 0 });
    expect(fetchText).not.toHaveBeenCalled();
    const [row] = await db.select().from(feedSourcesTable).where(eq(feedSourcesTable.url, RETIRED_URL));
    expect(row).toMatchObject({ lastError: null, lastFetchedAt: null, etag: null });
  });

  it('保存期間が 7 日なので、それより古い投稿だけを期限切れにし、rss の記事は 90 日まで残す', async () => {
    const fetchText = vi.fn<SafeFetcher['fetchText']>(async () => ok(EMPTY_RSS));
    const { db, collect, addSource, addEntry } = setup(fetchText);
    const retired = await addSource(RETIRED_FEED_SOURCE_KIND, RETIRED_URL);
    const rss = await addSource('rss', RSS_URL);
    await addEntry(retired, 'old-retired', NOW - (X_USER_RETENTION_DAYS + 1) * DAY);
    await addEntry(retired, 'fresh-retired', NOW - (X_USER_RETENTION_DAYS - 1) * DAY);
    await addEntry(rss, 'old-rss', NOW - (X_USER_RETENTION_DAYS + 1) * DAY);

    const result = await collect.run();

    expect(result.val).toMatchObject({ expired: 1 });
    expect((await db.select().from(feedEntriesTable)).map((row) => row.guid).toSorted()).toEqual([
      'fresh-retired',
      'old-rss',
    ]);
  });

  it('期限切れの投稿のイベントだけを D1 から消し、feedEntry.expired は残す', async () => {
    const fetchText = vi.fn<SafeFetcher['fetchText']>(async () => ok(EMPTY_RSS));
    const { db, collect, addSource, addEntry } = setup(fetchText);
    const retired = await addSource(RETIRED_FEED_SOURCE_KIND, RETIRED_URL);
    const rss = await addSource('rss', RSS_URL);
    const publishedAt = NOW - (X_USER_RETENTION_DAYS + 1) * DAY;
    const oldRetiredId = await addEntry(retired, 'old-retired', publishedAt);
    const oldRssId = await addEntry(rss, 'old-rss', publishedAt);
    const freshRetiredId = await addEntry(retired, 'fresh-retired', NOW - DAY);
    for (const feedEntryId of [oldRetiredId, oldRssId, freshRetiredId]) {
      await db.insert(domainEventsTable).values({
        eventId: `bookmark-${feedEntryId}`,
        aggregateId: JSON.stringify({ feedEntryId }),
        aggregateName: 'feedEntry',
        aggregateState: JSON.stringify({ title: `text-${feedEntryId}` }),
        eventName: 'feedEntry.bookmarkCountUpdated',
        eventPayload: JSON.stringify({ feedEntryId, hatenaBookmarkCount: 1 }),
        occurredAt: new Date(NOW),
      });
    }

    await collect.run();

    const events = await db.select().from(domainEventsTable);
    const summarize = (eventName: string) =>
      events.filter((event) => event.eventName === eventName).map((event) => {
        const id = (JSON.parse(event.aggregateId) as { feedEntryId: string }).feedEntryId;
        return id === oldRetiredId ? 'old-retired' : id === oldRssId ? 'old-rss' : 'fresh-retired';
      }).toSorted();
    expect(summarize('feedEntry.collected')).toEqual(['fresh-retired', 'old-rss']);
    expect(summarize('feedEntry.bookmarkCountUpdated')).toEqual(['fresh-retired', 'old-rss']);
    expect(summarize('feedEntry.expired')).toEqual(['old-retired']);
    expect(JSON.stringify(events)).not.toContain('description-old-retired');
  });
});
