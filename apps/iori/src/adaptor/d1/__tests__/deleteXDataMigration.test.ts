import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';

const migrationsDir = new URL('../../../../drizzle-d1/', import.meta.url);
const migrationFiles = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();
const targetIndex = migrationFiles.findIndex((name) => name.includes('delete_x_data'));

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const migrate = (sqlite: DatabaseSync, files: readonly string[]) => {
  for (const file of files) sqlite.exec(readFileSync(new URL(file, migrationsDir), 'utf8'));
};

const X_SOURCE = 'source-x';
const RSS_SOURCE = 'source-rss';
const X_ENTRY = 'entry-x';
const RSS_ENTRY = 'entry-rss';
const X_POST_IN_DIGEST = 'post-x-1';
const X_POST_IN_EVENT_ONLY = 'post-x-2';
const DM_POST = 'post-dm-1';
const OTHER_DM_POST = 'post-dm-2';
const QUOTING_POST = 'post-quoting';
const ORIGIN = 'https://example.com/users/kosui';
const INVALID_STATE = 'xPostsPostId: not json';
const INVALID_PAYLOAD = '{"xPostFeedEntryIds": [';

const seed = (sqlite: DatabaseSync) => {
  const run = (sql: string, ...params: Array<string | number | null>) => sqlite.prepare(sql).run(...params);
  run('INSERT INTO users(userId,username) VALUES (?,?)', 'user-1', 'kosui');
  run(
    'INSERT INTO actors(actorId,uri,inboxUrl,type) VALUES (?,?,?,?)',
    'actor-1',
    ORIGIN,
    `${ORIGIN}/inbox`,
    'local',
  );
  run('INSERT INTO local_actors(actorId,userId) VALUES (?,?)', 'actor-1', 'user-1');

  const addSource = (id: string, kind: string, url: string) =>
    run(
      'INSERT INTO feed_sources(feedSourceId,kind,url,title,enabled,createdAt) VALUES (?,?,?,?,?,?)',
      id,
      kind,
      url,
      id,
      1,
      1_000,
    );
  addSource(X_SOURCE, 'x_user', 'https://x.com/jack');
  addSource(RSS_SOURCE, 'rss', 'https://example.com/feed.xml');
  const addEntry = (id: string, sourceId: string) =>
    run(
      'INSERT INTO feed_entries(feedEntryId,feedSourceId,guid,url,title,description,fetchedAt) VALUES (?,?,?,?,?,?,?)',
      id,
      sourceId,
      id,
      `https://example.com/${id}`,
      id,
      '',
      1_000,
    );
  addEntry(X_ENTRY, X_SOURCE);
  addEntry(RSS_ENTRY, RSS_SOURCE);

  for (const postId of [X_POST_IN_DIGEST, X_POST_IN_EVENT_ONLY, DM_POST, OTHER_DM_POST, QUOTING_POST]) {
    run(
      'INSERT INTO posts(postId,actorId,content,createdAt,type) VALUES (?,?,?,?,?)',
      postId,
      'actor-1',
      postId,
      1_000,
      'local',
    );
    run(
      'INSERT INTO local_posts(postId,userId,visibility,createdAt) VALUES (?,?,?,?)',
      postId,
      'user-1',
      'direct',
      1_000,
    );
    run('INSERT INTO direct_post_participants(postId,actorUri) VALUES (?,?)', postId, ORIGIN);
    run(
      'INSERT INTO timeline_items(timelineItemId,type,actorId,postId,createdAt) VALUES (?,?,?,?,?)',
      `timeline-${postId}`,
      'post',
      'actor-1',
      postId,
      1_000,
    );
    run(
      'INSERT INTO post_images(imageId,postId,url,createdAt) VALUES (?,?,?,?)',
      `image-${postId}`,
      postId,
      'https://example.com/i.png',
      1_000,
    );
    run(
      'INSERT INTO likes(likeId,actorId,postId,type,createdAt) VALUES (?,?,?,?,?)',
      `like-${postId}`,
      'actor-1',
      postId,
      'local',
      1_000,
    );
    run('INSERT INTO local_likes(likeId) VALUES (?)', `like-${postId}`);
    run(
      'INSERT INTO bookmarks(bookmarkId,actorId,postId,createdAt) VALUES (?,?,?,?)',
      `bookmark-${postId}`,
      'actor-1',
      postId,
      1_000,
    );
    run(
      'INSERT INTO notifications(notificationId,recipientUserId,type,createdAt) VALUES (?,?,?,?)',
      `notification-${postId}`,
      'user-1',
      'mention',
      1_000,
    );
    run(
      'INSERT INTO notification_mentions(notificationId,recipientUserId,mentionerActorId,mentionPostId) VALUES (?,?,?,?)',
      `notification-${postId}`,
      'user-1',
      'actor-1',
      postId,
    );
  }
  run('INSERT INTO post_quotes(postId,quoteUri) VALUES (?,?)', QUOTING_POST, `${ORIGIN}/posts/${X_POST_IN_DIGEST}`);
  run('INSERT INTO post_quotes(postId,quoteUri) VALUES (?,?)', X_POST_IN_EVENT_ONLY, 'https://example.com/elsewhere');
  run('INSERT INTO post_quotes(postId,quoteUri) VALUES (?,?)', DM_POST, `${ORIGIN}/posts/${OTHER_DM_POST}`);

  const addDigest = (digestId: string, postId: string, xPostsPostId: string | null) =>
    run(
      'INSERT INTO digests(digestId,userId,digestDate,postId,xPostsPostId,createdAt,trigger,topicKey) VALUES (?,?,?,?,?,?,?,?)',
      digestId,
      'user-1',
      '2026-11-05',
      postId,
      xPostsPostId,
      2_000,
      'scheduled',
      digestId,
    );
  addDigest('digest-1', DM_POST, X_POST_IN_DIGEST);
  addDigest('digest-2', OTHER_DM_POST, null);
  run('INSERT INTO digest_x_posts(digestId,rank,feedEntryId) VALUES (?,?,?)', 'digest-1', 1, X_ENTRY);
  const addItem = (id: string, digestId: string, feedEntryId: string, rank: number) =>
    run(
      'INSERT INTO digest_items(digestItemId,digestId,feedEntryId,url,title,rank) VALUES (?,?,?,?,?,?)',
      id,
      digestId,
      feedEntryId,
      `https://example.com/${feedEntryId}`,
      id,
      rank,
    );
  addItem('item-rss', 'digest-1', RSS_ENTRY, 1);
  addItem('item-x', 'digest-1', X_ENTRY, 2);

  const addEvent = (
    eventId: string,
    aggregateName: string,
    aggregateId: string,
    eventName: string,
    aggregateState: unknown,
    eventPayload: unknown,
  ) =>
    run(
      'INSERT INTO domain_events(eventId,aggregateId,aggregateName,aggregateState,eventName,eventPayload,occurredAt) VALUES (?,?,?,?,?,?,?)',
      eventId,
      aggregateId,
      aggregateName,
      aggregateState === null ? null : JSON.stringify(aggregateState),
      eventName,
      JSON.stringify(eventPayload),
      1_000,
    );
  addEvent('post-created-x1', 'post', X_POST_IN_DIGEST, 'post.created', { postId: X_POST_IN_DIGEST }, {});
  addEvent('post-deleted-x1', 'post', X_POST_IN_DIGEST, 'post.deleted', null, { postId: X_POST_IN_DIGEST });
  addEvent('post-created-x2', 'post', JSON.stringify(X_POST_IN_EVENT_ONLY), 'post.created', {}, {});
  addEvent('post-created-dm', 'post', DM_POST, 'post.created', { postId: DM_POST }, {});

  const digestState = (digestId: string, postId: string, xPostsPostId: string | null, extra = {}) => ({
    digestId,
    postId,
    xPostsPostId,
    topicKey: digestId,
    ...extra,
  });
  const digest1 = digestState('digest-1', DM_POST, X_POST_IN_DIGEST);
  const digest2 = digestState('digest-2', OTHER_DM_POST, X_POST_IN_EVENT_ONLY, { xPostFeedEntryIds: [X_ENTRY] });
  addEvent('digest-created-1', 'digest', '{"digestId":"digest-1"}', 'digest.created', digest1, digest1);
  addEvent('digest-created-2', 'digest', '{"digestId":"digest-2"}', 'digest.created', digest2, digest2);
  addEvent('digest-removed-2', 'digest', '{"digestId":"digest-2"}', 'digest.xPostsRemoved', digest2, digest2);
  addEvent('digest-expired-2', 'digest', '{"digestId":"digest-2"}', 'digest.expired', null, { digestId: 'digest-2' });
  const addRawEvent = (
    eventId: string,
    aggregateId: string,
    aggregateState: string,
    eventPayload: string,
  ) =>
    run(
      'INSERT INTO domain_events(eventId,aggregateId,aggregateName,aggregateState,eventName,eventPayload,occurredAt) VALUES (?,?,?,?,?,?,?)',
      eventId,
      aggregateId,
      'digest',
      aggregateState,
      'digest.created',
      eventPayload,
      1_000,
    );
  addRawEvent('digest-invalid-both', '{"digestId":"digest-3"}', INVALID_STATE, INVALID_PAYLOAD);
  addRawEvent(
    'digest-invalid-payload',
    '{"digestId":"digest-4"}',
    JSON.stringify(digestState('digest-4', DM_POST, X_POST_IN_DIGEST)),
    INVALID_PAYLOAD,
  );

  const entryId = (id: string) => JSON.stringify({ feedEntryId: id });
  const sourceId = (id: string) => JSON.stringify({ feedSourceId: id });
  addEvent('entry-collected-x', 'feedEntry', entryId(X_ENTRY), 'feedEntry.collected', {
    feedEntryId: X_ENTRY,
    feedSourceId: X_SOURCE,
  }, { feedSourceId: X_SOURCE });
  addEvent('entry-expired-x', 'feedEntry', entryId(X_ENTRY), 'feedEntry.expired', null, { feedEntryId: X_ENTRY });
  addEvent('entry-collected-rss', 'feedEntry', entryId(RSS_ENTRY), 'feedEntry.collected', {
    feedEntryId: RSS_ENTRY,
    feedSourceId: RSS_SOURCE,
  }, { feedSourceId: RSS_SOURCE });
  addEvent('entry-expired-rss', 'feedEntry', entryId(RSS_ENTRY), 'feedEntry.expired', null, { feedEntryId: RSS_ENTRY });
  addEvent('source-created-x', 'feedSource', sourceId(X_SOURCE), 'feedSource.created', {
    feedSourceId: X_SOURCE,
    kind: 'x_user',
  }, {});
  addEvent('source-fetched-x', 'feedSource', sourceId(X_SOURCE), 'feedSource.fetched', {
    feedSourceId: X_SOURCE,
    kind: 'x_user',
  }, {});
  addEvent('source-created-rss', 'feedSource', sourceId(RSS_SOURCE), 'feedSource.created', {
    feedSourceId: RSS_SOURCE,
    kind: 'rss',
  }, {});

  const timelineState = (postId: string) => ({ timelineItemId: `timeline-${postId}`, postId });
  addEvent(
    'timeline-created-x1',
    'timelineItem',
    '{"timelineItemId":"timeline-x1"}',
    'timelineItem.created',
    timelineState(X_POST_IN_DIGEST),
    {},
  );
  addEvent('timeline-created-x2', 'timelineItem', '{"timelineItemId":"timeline-x2"}', 'timelineItem.created', null, {
    postId: X_POST_IN_EVENT_ONLY,
  });
  addEvent(
    'timeline-created-dm',
    'timelineItem',
    '{"timelineItemId":"timeline-dm"}',
    'timelineItem.created',
    timelineState(DM_POST),
    {},
  );
  addEvent(
    'notification-created-x1',
    'notification',
    '{"notificationId":"n-x1"}',
    'notification.mentionNotificationCreated',
    null,
    { notificationId: 'n-x1', mentionPostId: X_POST_IN_DIGEST },
  );
  addEvent(
    'notification-created-dm',
    'notification',
    '{"notificationId":"n-dm"}',
    'notification.mentionNotificationCreated',
    null,
    { notificationId: 'n-dm', mentionPostId: DM_POST },
  );
};

const setupAfterMigration = () => {
  if (targetIndex < 0) throw new Error('delete_x_data の migration が見つからない');
  const sqlite = new DatabaseSync(':memory:');
  databases.push(sqlite);
  migrate(sqlite, migrationFiles.slice(0, targetIndex));
  seed(sqlite);
  sqlite.exec('BEGIN');
  migrate(sqlite, [migrationFiles[targetIndex]!]);
  sqlite.exec('COMMIT');
  return sqlite;
};

const column = (sqlite: DatabaseSync, sql: string): string[] =>
  (sqlite.prepare(sql).all() as Array<Record<string, string>>).map((row) => Object.values(row)[0]!);

const ALL_POSTS = [DM_POST, OTHER_DM_POST, QUOTING_POST, X_POST_IN_DIGEST, X_POST_IN_EVENT_ONLY].sort();

describe('delete_x_data migration', () => {
  it('X の取り込み元と、その記事と、ダイジェストの項目を消し、X 以外を残す', () => {
    const sqlite = setupAfterMigration();

    expect(column(sqlite, 'SELECT feedSourceId FROM feed_sources')).toEqual([RSS_SOURCE]);
    expect(column(sqlite, 'SELECT feedEntryId FROM feed_entries')).toEqual([RSS_ENTRY]);
    expect(column(sqlite, 'SELECT digestItemId FROM digest_items')).toEqual(['item-rss']);
  });

  it('投稿と、投稿に紐づく行を消さない', () => {
    const sqlite = setupAfterMigration();

    expect(column(sqlite, 'SELECT postId FROM posts ORDER BY postId')).toEqual(ALL_POSTS);
    for (
      const table of ['local_posts', 'direct_post_participants', 'timeline_items', 'post_images', 'likes', 'bookmarks']
    ) {
      expect(column(sqlite, `SELECT postId FROM ${table} ORDER BY postId`), table).toEqual(ALL_POSTS);
    }
    expect(column(sqlite, 'SELECT COUNT(*) FROM local_likes')).toEqual([5]);
    expect(column(sqlite, 'SELECT COUNT(*) FROM notification_mentions')).toEqual([5]);
    expect(column(sqlite, 'SELECT COUNT(*) FROM notifications')).toEqual([5]);
    expect(column(sqlite, 'SELECT COUNT(*) FROM post_quotes')).toEqual([3]);
  });

  it('feedSource の X のイベントと digest.xPostsRemoved を消し、X 以外のイベントと、投稿と feedEntry のイベントを残す', () => {
    const sqlite = setupAfterMigration();

    expect(column(sqlite, 'SELECT eventId FROM domain_events ORDER BY eventId')).toEqual([
      'digest-created-1',
      'digest-created-2',
      'digest-expired-2',
      'digest-invalid-both',
      'digest-invalid-payload',
      'entry-collected-rss',
      'entry-collected-x',
      'entry-expired-rss',
      'entry-expired-x',
      'notification-created-dm',
      'notification-created-x1',
      'post-created-dm',
      'post-created-x1',
      'post-created-x2',
      'post-deleted-x1',
      'source-created-rss',
      'timeline-created-dm',
      'timeline-created-x1',
      'timeline-created-x2',
    ]);
  });

  it('digest の集約から X のキーを取り除き、ほかのキーを残す', () => {
    const sqlite = setupAfterMigration();

    const digestEvents = sqlite.prepare(
      'SELECT aggregateState, eventPayload FROM domain_events WHERE eventId IN (\'digest-created-1\', \'digest-created-2\') ORDER BY eventId',
    ).all() as Array<{ aggregateState: string; eventPayload: string }>;
    expect(digestEvents.map((row) => [JSON.parse(row.aggregateState), JSON.parse(row.eventPayload)])).toEqual([
      [
        { digestId: 'digest-1', postId: DM_POST, topicKey: 'digest-1' },
        { digestId: 'digest-1', postId: DM_POST, topicKey: 'digest-1' },
      ],
      [
        { digestId: 'digest-2', postId: OTHER_DM_POST, topicKey: 'digest-2' },
        { digestId: 'digest-2', postId: OTHER_DM_POST, topicKey: 'digest-2' },
      ],
    ]);
  });

  it('JSON として読めない aggregateState と eventPayload を持つ digest の行があっても失敗せず、その値を変えない', () => {
    const sqlite = setupAfterMigration();

    const rows = sqlite.prepare(
      'SELECT eventId, aggregateState, eventPayload FROM domain_events WHERE eventId LIKE \'digest-invalid-%\' ORDER BY eventId',
    ).all() as Array<{ eventId: string; aggregateState: string; eventPayload: string }>;
    expect(rows.map((row) => row.eventId)).toEqual(['digest-invalid-both', 'digest-invalid-payload']);
    expect(rows[0]).toMatchObject({ aggregateState: INVALID_STATE, eventPayload: INVALID_PAYLOAD });
    expect(JSON.parse(rows[1]!.aggregateState)).toEqual({
      digestId: 'digest-4',
      postId: DM_POST,
      topicKey: 'digest-4',
    });
    expect(rows[1]!.eventPayload).toBe(INVALID_PAYLOAD);
  });

  it('digest_x_posts を空にし、digests.xPostsPostId をすべて NULL にして、作業用の表を作らず、digests の行と外部キーを保つ', () => {
    const sqlite = setupAfterMigration();

    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM digest_x_posts').get()).toEqual({ n: 0 });
    expect(column(sqlite, 'SELECT xPostsPostId FROM digests WHERE xPostsPostId IS NOT NULL')).toEqual([]);
    expect(column(sqlite, 'SELECT name FROM sqlite_master WHERE name LIKE \'\\_\\_%\' ESCAPE \'\\\'')).toEqual([]);
    expect(sqlite.prepare('SELECT digestId, postId FROM digests ORDER BY digestId').all()).toEqual([
      { digestId: 'digest-1', postId: DM_POST },
      { digestId: 'digest-2', postId: OTHER_DM_POST },
    ]);
    expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });
});
