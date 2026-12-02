import { describe, expect, it } from 'vitest';

import { createSqliteD1Fixture } from '../../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1AllFeedSourcesResolver } from '../../adaptor/d1/feedSource/allFeedSourcesResolver.ts';
import { createD1FeedSourceCreatedStore } from '../../adaptor/d1/feedSource/feedSourceCreatedStore.ts';
import { createD1FeedSourcesResolverByEnabled } from '../../adaptor/d1/feedSource/feedSourcesResolverByEnabled.ts';
import { Instant } from '../../domain/instant/instant.ts';
import { AddFeedSourceUseCase } from '../addFeedSource.ts';

const NOW = Instant.orThrow(Date.UTC(2026, 10, 5, 12));

const setup = () => {
  const { sqlite, db } = createSqliteD1Fixture();
  const allFeedSourcesResolver = createD1AllFeedSourcesResolver(db);
  const feedSourceCreatedStore = createD1FeedSourceCreatedStore(db);
  const add = AddFeedSourceUseCase.create({ allFeedSourcesResolver, feedSourceCreatedStore, now: () => NOW });
  const count = () => (sqlite.prepare('SELECT count(*) AS n FROM feed_sources').get() as { n: number }).n;
  const eventNames = () =>
    (sqlite.prepare('SELECT eventName FROM domain_events WHERE aggregateName = \'feedSource\' ORDER BY rowid')
      .all() as Array<{ eventName: string }>).map((row) => row.eventName);
  return { sqlite, add, count, eventNames, enabledResolver: createD1FeedSourcesResolverByEnabled(db) };
};

describe('AddFeedSource', () => {
  it('rss の情報源を有効な状態で保存し、保存した情報源を返す', async () => {
    const { add, sqlite, eventNames } = setup();

    const result = await add.run({ kind: 'rss', url: 'https://example.com/feed.xml', title: 'ブログ' });

    expect(result).toMatchObject({
      ok: true,
      val: {
        kind: 'rss',
        url: 'https://example.com/feed.xml',
        title: 'ブログ',
        enabled: true,
        lastFetchedAt: null,
        lastError: null,
        createdAt: NOW,
      },
    });
    expect(sqlite.prepare('SELECT kind, url, title, enabled FROM feed_sources').all()).toEqual([
      { kind: 'rss', url: 'https://example.com/feed.xml', title: 'ブログ', enabled: 1 },
    ]);
    expect(eventNames()).toEqual(['feedSource.created']);
  });

  it('同じ URL が既にあれば FeedSourceAlreadyExistsError にして、何も書かない', async () => {
    const { add, count, eventNames } = setup();
    await add.run({ kind: 'rss', url: 'https://example.com/feed.xml', title: 'ブログ' });

    const result = await add.run({ kind: 'rss', url: 'https://example.com/feed.xml', title: '別の名前' });

    expect(result).toMatchObject({
      ok: false,
      err: { type: 'FeedSourceAlreadyExistsError', detail: { url: 'https://example.com/feed.xml' } },
    });
    expect(count()).toBe(1);
    expect(eventNames()).toEqual(['feedSource.created']);
  });

  it.each([
    ['URL が ftp', { url: 'ftp://example.com/feed.xml', title: 'ブログ' }],
  ])('%s なら ParseError にして、何も書かない', async (_label, input) => {
    const { add, count } = setup();

    const result = await add.run({ kind: 'rss', ...input });

    expect(result).toMatchObject({ ok: false, err: { kind: 'ParseError' } });
    expect(count()).toBe(0);
  });
});
