import { describe, expect, it } from 'vitest';

import { RETIRED_FEED_SOURCE_KIND } from '../../../domain/feedSource/feedSource.ts';
import { FeedSourceId } from '../../../domain/feedSource/feedSourceId.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { createD1FeedEntriesResolverByFetchedBefore } from '../feedEntry/feedEntriesResolverByFetchedBefore.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const setup = () => {
  const { sqlite, db } = createSqliteD1Fixture();
  let counter = 1000;
  const addFeedSource = (kind: string) => {
    const feedSourceId = uuid(++counter);
    sqlite.prepare('INSERT INTO feed_sources(feedSourceId,kind,url,title,enabled,createdAt) VALUES (?,?,?,?,?,?)')
      .run(feedSourceId, kind, `https://feeds.example/${feedSourceId}`, kind, 1, 1_000);
    return FeedSourceId.orThrow(feedSourceId);
  };
  const addEntry = (feedSourceId: string, guid: string, publishedAt = 10_000) => {
    sqlite.prepare(
      'INSERT INTO feed_entries(feedEntryId,feedSourceId,guid,url,title,description,publishedAt,fetchedAt) VALUES (?,?,?,?,?,?,?,?)',
    ).run(uuid(++counter), feedSourceId, guid, `https://example.com/${guid}`, guid, guid, publishedAt, publishedAt);
  };
  return { addFeedSource, addEntry, db };
};

describe('createD1FeedEntriesResolverByFetchedBefore', () => {
  const guidsOf = async (
    db: ReturnType<typeof setup>['db'],
    options: Parameters<ReturnType<typeof createD1FeedEntriesResolverByFetchedBefore>['resolve']>[0],
  ) => (await createD1FeedEntriesResolverByFetchedBefore(db).resolve(options)).val.map((entry) => entry.guid).sort();

  const seeded = () => {
    const t = setup();
    for (const kind of ['rss', RETIRED_FEED_SOURCE_KIND, 'thoughtworks_radar']) t.addEntry(t.addFeedSource(kind), kind);
    return t;
  };

  it('kinds を渡すと、その kind の情報源の記事だけを返す', async () => {
    const { db } = seeded();
    expect(await guidsOf(db, { fetchedBefore: Instant.orThrow(20_000), limit: 10, kinds: [RETIRED_FEED_SOURCE_KIND] }))
      .toEqual([RETIRED_FEED_SOURCE_KIND]);
  });

  it('excludedKinds を渡すと、その kind の情報源の記事を除く', async () => {
    const { db } = seeded();
    expect(
      await guidsOf(db, {
        fetchedBefore: Instant.orThrow(20_000),
        limit: 10,
        excludedKinds: ['thoughtworks_radar', RETIRED_FEED_SOURCE_KIND],
      }),
    ).toEqual(['rss']);
  });

  it('fetchedBefore より新しい記事は返さない', async () => {
    const { db } = seeded();
    expect(await guidsOf(db, { fetchedBefore: Instant.orThrow(10_000), limit: 10, kinds: [RETIRED_FEED_SOURCE_KIND] }))
      .toEqual([]);
  });
});
