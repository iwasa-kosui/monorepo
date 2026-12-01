import { RA, Result } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { createBlueskyThumbnailFetcher } from '../../adaptor/bluesky/thumbnailFetcher.ts';
import { createMastodonSeed, SEED_ORIGIN } from '../../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1BlueskyCrosspostDeletedStore } from '../../adaptor/d1/blueskyCrosspost/blueskyCrosspostDeletedStore.ts';
import { createD1BlueskyCrosspostResolver } from '../../adaptor/d1/blueskyCrosspost/blueskyCrosspostResolver.ts';
import { createD1BlueskyCrosspostSavedStore } from '../../adaptor/d1/blueskyCrosspost/blueskyCrosspostSavedStore.ts';
import { createD1BlueskyCrosspostsResolverByRetryable } from '../../adaptor/d1/blueskyCrosspost/blueskyCrosspostsResolverByRetryable.ts';
import { createD1BlueskyTimelineItemsDeletedStore } from '../../adaptor/d1/blueskyTimeline/blueskyTimelineItemsDeletedStore.ts';
import { createD1PostImagesResolverByPostId } from '../../adaptor/d1/image/postImagesResolver.ts';
import { createD1LinkPreviewsResolverByPostId } from '../../adaptor/d1/linkPreview/linkPreviewsResolverByPostId.ts';
import { createD1LocalPostResolverByUri } from '../../adaptor/d1/post/localPostResolverByUri.ts';
import { createD1PostQuotesResolverByPostIds } from '../../adaptor/d1/post/postQuotesResolverByPostIds.ts';
import { createD1PostResolver } from '../../adaptor/d1/post/postResolver.ts';
import { createD1UserResolver } from '../../adaptor/d1/user/userResolver.ts';
import { BlueskyCrosspost } from '../../domain/blueskyCrosspost/blueskyCrosspost.ts';
import type { BlueskyBlob, BlueskyPostRecord } from '../../domain/blueskyCrosspost/blueskyPostRecord.ts';
import { blueskyRkeyOf } from '../../domain/blueskyCrosspost/blueskyRkey.ts';
import { Instant } from '../../domain/instant/instant.ts';
import type { PostId } from '../../domain/post/postId.ts';
import { appendQuoteInline } from '../../domain/post/quoteInline.ts';
import type { UserId } from '../../domain/user/userId.ts';
import type { BlueskyClient, BlueskyClientError, BlueskyQueryClient } from '../../ports/blueskyClient.ts';
import type { PostImageObjectStore } from '../../ports/postImageObjectStore.ts';
import { RemoveBlueskyCrosspostUseCase } from '../removeBlueskyCrosspost.ts';
import { RetryBlueskyCrosspostsUseCase } from '../retryBlueskyCrossposts.ts';
import { ScheduleBlueskyCrosspostUseCase } from '../scheduleBlueskyCrosspost.ts';
import { SendBlueskyCrosspostUseCase } from '../sendBlueskyCrosspost.ts';

const NOW = Instant.orThrow(Date.UTC(2026, 10, 8, 12, 0));
const CREATED_AT = Date.UTC(2026, 10, 8, 11, 0);
const LINK_PREVIEW_ID = '00000000-0000-4000-8000-0000000000aa';

const failure = (message: string): BlueskyClientError => ({ type: 'BlueskyClientError', kind: 'http', message });

/** 1 人の利用者の Bluesky アカウントへのクライアント。送ったものと消したものを記録する */
const createRecordingClient = (query: BlueskyQueryClient['query']) => {
  const uploaded: Array<{ bytes: Uint8Array; mimeType: string }> = [];
  const created: BlueskyPostRecord[] = [];
  const deleted: string[] = [];
  const rkeys: string[] = [];
  const behavior = {
    createRecord: (
      _record: BlueskyPostRecord,
      _rkey: string,
    ): Result<{ uri: string; cid: string; rkey: string }, BlueskyClientError> =>
      Result.ok({
        uri: `at://did:plc:abc/app.bsky.feed.post/3k${created.length}`,
        cid: `bafycid${created.length}`,
        rkey: `3k${created.length}`,
      }),
    getRecord: (_rkey: string): Result<{ uri: string; cid: string; rkey: string }, BlueskyClientError> =>
      Result.err(failure('getRecord failed: status 400 RecordNotFound')),
    deleteRecord: (): Result<void, BlueskyClientError> => Result.ok(undefined),
    uploadBlob: (): Result<void, BlueskyClientError> => Result.ok(undefined),
  };
  const client: BlueskyClient & BlueskyQueryClient = {
    query,
    uploadBlob: async (input) => {
      uploaded.push(input);
      const failed = behavior.uploadBlob();
      if (!failed.ok) return failed;
      const blob: BlueskyBlob = {
        $type: 'blob',
        ref: { $link: `blob${uploaded.length}` },
        mimeType: input.mimeType,
        size: input.bytes.byteLength,
      };
      return RA.ok(blob);
    },
    createRecord: async (record, rkey) => {
      rkeys.push(rkey);
      const result = behavior.createRecord(record, rkey);
      if (result.ok) created.push(record);
      return result;
    },
    createPostWithGates: async () => RA.err(failure('createPostWithGates is not used')),
    getRecord: async (rkey) => behavior.getRecord(rkey),
    deleteRecord: async (rkey) => {
      deleted.push(rkey);
      return behavior.deleteRecord();
    },
    createLike: async () => RA.err(failure('createLike is not used')),
    deleteLike: async () => RA.err(failure('deleteLike is not used')),
    createRepost: async () => RA.err(failure('createRepost is not used')),
    deleteRepost: async () => RA.err(failure('deleteRepost is not used')),
    muteActor: async () => RA.err(failure('muteActor is not used')),
    unmuteActor: async () => RA.err(failure('unmuteActor is not used')),
    muteThread: async () => RA.err(failure('muteThread is not used')),
    unmuteThread: async () => RA.err(failure('unmuteThread is not used')),
    createBlock: async () => RA.err(failure('createBlock is not used')),
    deleteBlock: async () => RA.err(failure('deleteBlock is not used')),
    createReport: async () => RA.err(failure('createReport is not used')),
    createFollow: async () => RA.err(failure('createFollow is not used')),
    deleteFollow: async () => RA.err(failure('deleteFollow is not used')),
    updateSeen: async () => RA.err(failure('updateSeen is not used')),
    createBookmark: async () => RA.err(failure('createBookmark is not used')),
    deleteBookmark: async () => RA.err(failure('deleteBookmark is not used')),
    getProfileRecord: async () => RA.err(failure('getProfileRecord is not used')),
    putProfileRecord: async () => RA.err(failure('putProfileRecord is not used')),
  };
  return { client, uploaded, created, deleted, rkeys, behavior };
};

const setup = () => {
  const fixture = createSqliteD1Fixture();
  const { db, sqlite } = fixture;
  const seed = createMastodonSeed(fixture);
  const actor = seed.addLocalActor('kosui');
  const waiting: Promise<unknown>[] = [];
  const waitUntil = (promise: Promise<unknown>) => {
    waiting.push(promise);
  };
  const flush = async () => {
    await Promise.all(waiting.splice(0));
  };

  const handleDids = new Map<string, string>([['alice.bsky.social', 'did:plc:alice']]);
  const queryBehavior = { throws: false };
  const query = vi.fn<BlueskyQueryClient['query']>(async (_nsid, params) => {
    if (queryBehavior.throws) throw new Error('network down');
    const did = handleDids.get(String(params.handle ?? ''));
    return did === undefined ? RA.err(failure('resolveHandle failed: status 400')) : RA.ok({ did });
  });

  const own = createRecordingClient(query);
  const { uploaded, created, deleted, rkeys, behavior } = own;
  const otherActor = seed.addLocalActor('alice');
  const other = createRecordingClient(query);
  const clients = new Map<string, BlueskyClient & BlueskyQueryClient>([
    [actor.userId, own.client],
    [otherActor.userId, other.client],
  ]);
  const clientFor = (userId: UserId) => {
    const client = clients.get(userId);
    if (client === undefined) throw new Error(`no Bluesky client for ${userId}`);
    return client;
  };
  const linked = new Set<string>([actor.userId, otherActor.userId]);

  const stored = new Map<string, { bytes: Uint8Array; contentType: string }>();
  const uploads: PostImageObjectStore = {
    put: async () => ({ key: 'unused', url: 'unused' }),
    get: async (imageId) => {
      const entry = stored.get(imageId);
      if (entry === undefined) return undefined;
      return {
        key: imageId,
        body: new Blob([entry.bytes.slice()]).stream() as never,
        contentType: entry.contentType,
      };
    },
  };
  const thumbnails = new Map<string, { bytes: Uint8Array; mimeType: string }>();
  const thumbnailFetcher = { fetch: async (url: string) => thumbnails.get(url) };

  const postResolver = createD1PostResolver(db);
  const localPostResolverByUri = createD1LocalPostResolverByUri(db, SEED_ORIGIN);
  const postQuotesResolver = createD1PostQuotesResolverByPostIds(db);
  const crosspostResolver = createD1BlueskyCrosspostResolver(db);
  const crosspostSavedStore = createD1BlueskyCrosspostSavedStore(db);
  const crosspostDeletedStore = createD1BlueskyCrosspostDeletedStore(db);
  const timelineItemsDeletedStore = createD1BlueskyTimelineItemsDeletedStore(db);
  const send = SendBlueskyCrosspostUseCase.create({
    postResolver,
    userResolver: createD1UserResolver(db),
    localPostResolverByUri,
    postQuotesResolver,
    postImagesResolver: createD1PostImagesResolverByPostId(db),
    linkPreviewsResolver: createD1LinkPreviewsResolverByPostId(db),
    crosspostResolver,
    crosspostSavedStore,
    crosspostDeletedStore,
    timelineItemsDeletedStore,
    uploads,
    thumbnailFetcher,
    clientFor,
    origin: SEED_ORIGIN,
    now: () => NOW,
  });
  const schedule = ScheduleBlueskyCrosspostUseCase.create({
    postResolver,
    localPostResolverByUri,
    crosspostResolver,
    crosspostSavedStore,
    send,
    isBlueskyLinked: async (userId) => linked.has(userId),
    waitUntil,
    now: () => NOW,
  });
  const remove = RemoveBlueskyCrosspostUseCase.create({
    crosspostResolver,
    crosspostSavedStore,
    crosspostDeletedStore,
    timelineItemsDeletedStore,
    clientFor,
    waitUntil,
    now: () => NOW,
  });
  const retry = RetryBlueskyCrosspostsUseCase.create({
    crosspostsResolverByRetryable: createD1BlueskyCrosspostsResolverByRetryable(db),
    crosspostSavedStore,
    crosspostDeletedStore,
    timelineItemsDeletedStore,
    clientFor,
    send,
    now: () => NOW,
  });

  const addPost = (
    options: {
      content?: string;
      inReplyToUri?: string | null;
      quoteUri?: string;
      summary?: string | null;
      sensitive?: boolean;
      visibility?: 'public' | 'unlisted' | 'private';
      author?: typeof actor;
    } = {},
  ) => {
    const post = seed.addLocalPost(options.author ?? actor, CREATED_AT, {
      content: options.quoteUri === undefined
        ? options.content ?? '<p>こんにちは <a href="https://example.com/x">example.com/x</a></p>'
        : appendQuoteInline(options.content ?? '<p>引用</p>', options.quoteUri),
      inReplyToUri: options.inReplyToUri,
      visibility: options.visibility,
    });
    sqlite.prepare('UPDATE posts SET summary = ?, sensitive = ? WHERE postId = ?').run(
      options.summary ?? null,
      options.sensitive === true ? 1 : 0,
      post.postId,
    );
    if (options.quoteUri !== undefined) {
      sqlite.prepare('INSERT INTO post_quotes(postId,quoteUri) VALUES (?,?)').run(post.postId, options.quoteUri);
    }
    return { ...post, postId: post.postId as PostId };
  };
  const insertTimelineItem = (feedItemId: string, uri: string, repostedByDid: string | null = null) =>
    sqlite.prepare(
      'INSERT INTO bluesky_timeline_items(userId,feedItemId,uri,cid,authorDid,authorHandle,text,facets,repostedByDid,postedAt,indexedAt,fetchedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    ).run(
      actor.userId,
      feedItemId,
      uri,
      'cid',
      'did:plc:abc',
      'kosui.bsky.social',
      'text',
      '[]',
      repostedByDid,
      1,
      1,
      1,
    );
  const timelineFeedItemIds = () =>
    (sqlite.prepare('SELECT feedItemId FROM bluesky_timeline_items ORDER BY feedItemId').all() as Array<
      { feedItemId: string }
    >).map(({ feedItemId }) => feedItemId);
  const row = async (postId: string) => Result.unsafeUnwrap(await crosspostResolver.resolve(postId as PostId));
  const addStoredImage = (postId: string, contentType: string, bytes: Uint8Array, alt: string | null = null) => {
    const imageId = seed.addImage(postId, `/uploads/PLACEHOLDER.png`, alt);
    sqlite.prepare('UPDATE post_images SET url = ? WHERE imageId = ?').run(`/uploads/${imageId}.png`, imageId);
    stored.set(imageId, { bytes, contentType });
    return imageId;
  };
  return {
    fixture,
    seed,
    actor,
    otherActor,
    other,
    linked,
    sqlite,
    flush,
    waiting,
    uploaded,
    created,
    deleted,
    rkeys,
    behavior,
    query,
    handleDids,
    queryBehavior,
    stored,
    thumbnails,
    thumbnailFetcher,
    send,
    schedule,
    remove,
    retry,
    addPost,
    addStoredImage,
    insertTimelineItem,
    timelineFeedItemIds,
    row,
  };
};

const run = async <T>(promise: RA<T, never>): Promise<T> => Result.unsafeUnwrap(await promise);

describe('ScheduleBlueskyCrosspostUseCase と SendBlueskyCrosspostUseCase', () => {
  it('pending を入れて waitUntil で送り、sent と uri、cid、rkey を保存する', async () => {
    const t = setup();
    const post = t.addPost();

    expect(await run(t.schedule.run({ postId: post.postId }))).toBe('pending');
    expect(await t.row(post.postId)).toMatchObject({ status: 'pending', attempts: 0 });
    expect(t.created).toEqual([]);

    await t.flush();

    expect(t.created).toHaveLength(1);
    expect(await t.row(post.postId)).toMatchObject({
      status: 'sent',
      uri: 'at://did:plc:abc/app.bsky.feed.post/3k0',
      cid: 'bafycid0',
      rkey: '3k0',
      rootUri: null,
      rootCid: null,
      updatedAt: NOW,
    });
  });

  it('同じ投稿を 2 回予約しても 1 回しか送らない', async () => {
    const t = setup();
    const post = t.addPost();

    await run(t.schedule.run({ postId: post.postId }));
    expect(await run(t.schedule.run({ postId: post.postId }))).toBe('noop');
    await t.flush();
    await run(t.send.run({ postId: post.postId }));

    expect(t.created).toHaveLength(1);
  });

  it('CW 付きの投稿は sent になり、画像を upload しない', async () => {
    const t = setup();
    const post = t.addPost({ summary: '注意', content: '<p>本文 <a href="https://example.com/x">x</a></p>' });
    t.addStoredImage(post.postId, 'image/png', new Uint8Array([1, 2, 3]), '猫');

    expect(await run(t.schedule.run({ postId: post.postId }))).toBe('pending');
    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({ status: 'sent', skipReason: null });
    expect(t.created).toHaveLength(1);
    expect(t.uploaded).toEqual([]);
  });

  it('親が送信済みの返信は root と parent を付け、行に root を保存する', async () => {
    const t = setup();
    const parent = t.addPost({ content: '<p>親</p>' });
    await run(t.schedule.run({ postId: parent.postId }));
    await t.flush();
    const reply = t.addPost({ content: '<p>返信</p>', inReplyToUri: parent.uri });

    await run(t.schedule.run({ postId: reply.postId }));
    await t.flush();

    const parentRef = { uri: 'at://did:plc:abc/app.bsky.feed.post/3k0', cid: 'bafycid0' };
    expect(t.created[1]?.reply).toEqual({ root: parentRef, parent: parentRef });
    expect(await t.row(reply.postId)).toMatchObject({
      status: 'sent',
      uri: 'at://did:plc:abc/app.bsky.feed.post/3k1',
      rootUri: parentRef.uri,
      rootCid: parentRef.cid,
    });

    const nested = t.addPost({ content: '<p>孫</p>', inReplyToUri: reply.uri });
    await run(t.schedule.run({ postId: nested.postId }));
    await t.flush();
    expect(t.created[2]?.reply).toEqual({
      root: parentRef,
      parent: { uri: 'at://did:plc:abc/app.bsky.feed.post/3k1', cid: 'bafycid1' },
    });
  });

  it('親が送信済みでない返信と、他人の投稿への返信は reply_to_unsent で skipped にする', async () => {
    const t = setup();
    const remote = t.seed.addRemoteActor('alice');
    const remotePost = t.seed.addRemotePost(remote, 1_000);
    const skippedParent = t.addPost({ inReplyToUri: remotePost.uri });
    await run(t.schedule.run({ postId: skippedParent.postId }));
    const replyToSkipped = t.addPost({ inReplyToUri: skippedParent.uri });
    const replyToRemote = t.addPost({ inReplyToUri: remotePost.uri });
    const neverScheduled = t.addPost();
    const replyToNeverScheduled = t.addPost({ inReplyToUri: neverScheduled.uri });

    for (const post of [replyToSkipped, replyToRemote, replyToNeverScheduled]) {
      expect(await run(t.schedule.run({ postId: post.postId }))).toBe('skipped');
      expect(await t.row(post.postId)).toMatchObject({ status: 'skipped', skipReason: 'reply_to_unsent' });
    }
    await t.flush();
    expect(t.created).toEqual([]);
  });

  it('Fediverse へのメンションを含む投稿は、送信済みの自分の投稿への返信でも送らない', async () => {
    const t = setup();
    const mention =
      '<span class="h-card"><a href="https://bot.example/users/bot" class="u-url mention">@<span>bot@bot.example</span></a></span>';
    const parent = t.addPost({ content: '<p>親</p>' });
    await run(t.schedule.run({ postId: parent.postId }));
    await t.flush();
    const topLevel = t.addPost({ content: `<p>${mention} 今日の天気は？</p>` });
    const reply = t.addPost({ content: `<p>${mention} ありがとう</p>`, inReplyToUri: parent.uri });

    for (const post of [topLevel, reply]) {
      expect(await run(t.schedule.run({ postId: post.postId }))).toBe('skipped');
      expect(await t.row(post.postId)).toMatchObject({ status: 'skipped', skipReason: 'fediverse_mention' });
    }
    await t.flush();
    expect(t.created).toHaveLength(1);
  });

  it('R2 の画像を alt つきで送る', async () => {
    const t = setup();
    const post = t.addPost({ content: '<p>写真</p>' });
    t.addStoredImage(post.postId, 'image/png', new Uint8Array([1, 2, 3]), '猫');

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.uploaded).toHaveLength(1);
    expect(Array.from(t.uploaded[0]!.bytes)).toEqual([1, 2, 3]);
    expect(t.uploaded[0]?.mimeType).toBe('image/png');
    expect(t.created[0]?.embed).toMatchObject({
      $type: 'app.bsky.embed.images',
      images: [{ alt: '猫', image: { ref: { $link: 'blob1' }, mimeType: 'image/png', size: 3 } }],
    });
  });

  it('R2 から読めない画像は外して画像の URL を付ける', async () => {
    const t = setup();
    const post = t.addPost({ content: '<p>写真</p>' });
    t.seed.addImage(post.postId, 'https://remote.example/elsewhere.png');

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created[0]?.text).toBe('写真\nhttps://remote.example/elsewhere.png');
    expect(t.created[0]?.embed).toBeUndefined();
  });

  it('画像が無ければ linkPreview を external にし、thumb を取得して送る', async () => {
    const t = setup();
    const post = t.addPost({ content: '<p>記事</p>' });
    t.sqlite.prepare(
      'INSERT INTO link_previews(linkPreviewId,postId,url,title,description,imageUrl,faviconUrl,siteName,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
    ).run(LINK_PREVIEW_ID, post.postId, 'https://example.com/a', 'タイトル', '説明', '/thumb.png', null, null, 1);
    t.thumbnails.set('https://example.com/thumb.png', { bytes: new Uint8Array([9, 9]), mimeType: 'image/png' });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created[0]?.embed).toEqual({
      $type: 'app.bsky.embed.external',
      external: {
        uri: 'https://example.com/a',
        title: 'タイトル',
        description: '説明',
        thumb: { $type: 'blob', ref: { $link: 'blob1' }, mimeType: 'image/png', size: 2 },
      },
    });
  });

  it('送信に失敗したら failed、attempts + 1、秘密を含まない lastError を保存し、予約の結果は変えない', async () => {
    const t = setup();
    t.behavior.createRecord = () => Result.err(failure('createRecord failed: status 500'));
    const post = t.addPost();

    expect(await run(t.schedule.run({ postId: post.postId }))).toBe('pending');
    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastError: 'createRecord failed: status 500',
      updatedAt: NOW,
    });
  });

  it('画像の uploadBlob に失敗したら failed にして createRecord を呼ばない', async () => {
    const t = setup();
    t.behavior.uploadBlob = () => Result.err(failure('uploadBlob failed: status 413'));
    const post = t.addPost();
    t.addStoredImage(post.postId, 'image/png', new Uint8Array([1]));

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({ status: 'failed', lastError: 'uploadBlob failed: status 413' });
    expect(t.created).toEqual([]);
  });

  it('thumb の uploadBlob に失敗しても thumb なしで送る', async () => {
    const t = setup();
    t.behavior.uploadBlob = () => Result.err(failure('uploadBlob failed: status 400'));
    const post = t.addPost({ content: '<p>記事</p>' });
    t.sqlite.prepare(
      'INSERT INTO link_previews(linkPreviewId,postId,url,title,description,imageUrl,faviconUrl,siteName,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
    ).run(LINK_PREVIEW_ID, post.postId, 'https://example.com/a', 'タイトル', null, '/t.png', null, null, 1);
    t.thumbnails.set('https://example.com/t.png', { bytes: new Uint8Array([1]), mimeType: 'image/png' });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({ status: 'sent' });
    expect(t.created[0]?.embed).toEqual({
      $type: 'app.bsky.embed.external',
      external: { uri: 'https://example.com/a', title: 'タイトル', description: '' },
    });
  });

  it('本文の Bluesky のハンドルを、DID に解決して mention facet にして送る', async () => {
    const t = setup();
    const post = t.addPost({
      content: '<p>こんにちは @alice.bsky.social さん <a href="https://example.com/x">example.com/x</a></p>',
    });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created[0]?.facets).toEqual([
      {
        index: { byteStart: 16, byteEnd: 34 },
        features: [{ $type: 'app.bsky.richtext.facet#mention', did: 'did:plc:alice' }],
      },
      {
        index: { byteStart: 42, byteEnd: 55 },
        features: [{ $type: 'app.bsky.richtext.facet#link', uri: 'https://example.com/x' }],
      },
    ]);
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent' });
  });

  it('ハンドルの解決で例外が起きても、mention facet なしで sent にする', async () => {
    const t = setup();
    t.queryBehavior.throws = true;
    const post = t.addPost({ content: '<p>@alice.bsky.social こんにちは</p>' });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created[0]?.text).toBe('@alice.bsky.social こんにちは');
    expect(t.created[0]).not.toHaveProperty('facets');
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent' });
  });

  it('予約の途中で例外が起きても reject せず error を返す', async () => {
    const t = setup();
    const post = t.addPost();
    t.sqlite.exec('DROP TABLE bluesky_crossposts');

    await expect(run(t.schedule.run({ postId: post.postId }))).resolves.toBe('error');
    expect(t.waiting).toEqual([]);
  });

  it('送信の途中で例外が起きたら failed にして reject しない', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    t.behavior.createRecord = () => {
      throw new Error('boom secret-token');
    };

    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({ status: 'failed', attempts: 1, lastError: 'unexpected error' });
  });

  it('送信時に投稿が消えていれば行を消す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    t.sqlite.exec('PRAGMA foreign_keys=OFF');
    t.sqlite.prepare('DELETE FROM local_posts WHERE postId = ?').run(post.postId);
    t.sqlite.prepare('DELETE FROM timeline_items WHERE postId = ?').run(post.postId);
    t.sqlite.prepare('DELETE FROM posts WHERE postId = ?').run(post.postId);

    await t.flush();

    expect(await t.row(post.postId)).toBeUndefined();
    expect(t.created).toEqual([]);
  });
});

describe('RemoveBlueskyCrosspostUseCase', () => {
  it('sent の行は waitUntil で deleteRecord を呼び、成功したら行を消す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(await run(t.remove.run({ postId: post.postId }))).toBe('deleting');
    expect(t.waiting).toHaveLength(1);
    await t.flush();

    expect(t.deleted).toEqual(['3k0']);
    expect(await t.row(post.postId)).toBeUndefined();
  });

  it('deleteRecord に成功したら、同じ uri の取り込み済みの行を repost も含めて消し、ほかの uri の行は残す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();
    const uri = 'at://did:plc:abc/app.bsky.feed.post/3k0';
    t.insertTimelineItem(uri, uri);
    t.insertTimelineItem(`${uri}#repost:did:plc:b`, uri, 'did:plc:b');
    t.insertTimelineItem('at://did:plc:other/app.bsky.feed.post/1', 'at://did:plc:other/app.bsky.feed.post/1');

    await run(t.remove.run({ postId: post.postId }));
    await t.flush();

    expect(await t.row(post.postId)).toBeUndefined();
    expect(t.timelineFeedItemIds()).toEqual(['at://did:plc:other/app.bsky.feed.post/1']);
  });

  it('deleteRecord に失敗したら、取り込み済みの行を消さない', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();
    const uri = 'at://did:plc:abc/app.bsky.feed.post/3k0';
    t.insertTimelineItem(uri, uri);
    t.behavior.deleteRecord = () => Result.err(failure('deleteRecord failed: status 500'));

    await run(t.remove.run({ postId: post.postId }));
    await t.flush();

    expect(t.timelineFeedItemIds()).toEqual([uri]);
  });

  it('uri が無い行を消すときは、取り込み済みの行に触れない', async () => {
    const t = setup();
    const post = t.addPost();
    await createD1BlueskyCrosspostSavedStore(t.fixture.db).save(
      BlueskyCrosspost.pending(post.postId, t.actor.userId as UserId, NOW),
    );
    t.insertTimelineItem('at://did:plc:other/app.bsky.feed.post/1', 'at://did:plc:other/app.bsky.feed.post/1');

    await run(t.remove.run({ postId: post.postId }));

    expect(t.timelineFeedItemIds()).toEqual(['at://did:plc:other/app.bsky.feed.post/1']);
  });

  it('deleteRecord に失敗したら行を残す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();
    t.behavior.deleteRecord = () => Result.err(failure('deleteRecord failed: status 500'));

    await run(t.remove.run({ postId: post.postId }));
    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({
      status: 'deleting',
      attempts: 1,
      lastError: 'deleteRecord failed: status 500',
      uri: 'at://did:plc:abc/app.bsky.feed.post/3k0',
      rkey: '3k0',
    });
  });

  it('deleteRecord を呼ぶ前に行を deleting で保存する', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();
    const statusesSeen: unknown[] = [];
    t.behavior.deleteRecord = () => {
      statusesSeen.push(t.sqlite.prepare('SELECT status FROM bluesky_crossposts WHERE postId = ?').get(post.postId));
      return Result.ok(undefined);
    };

    await run(t.remove.run({ postId: post.postId }));
    await t.flush();

    expect(statusesSeen).toEqual([{ status: 'deleting' }]);
    expect(await t.row(post.postId)).toBeUndefined();
  });

  it.each(['pending', 'failed', 'skipped'] as const)('%s の行は deleteRecord を呼ばずにすぐ消す', async (status) => {
    const t = setup();
    const post = t.addPost();
    const base = BlueskyCrosspost.pending(post.postId, t.actor.userId as UserId, NOW);
    const save = createD1BlueskyCrosspostSavedStore(t.fixture.db).save;
    await save(
      status === 'pending'
        ? base
        : status === 'failed'
        ? BlueskyCrosspost.markFailed(base, 'e', NOW)
        : BlueskyCrosspost.skipped(post.postId, t.actor.userId as UserId, 'sensitive', NOW),
    );

    expect(await run(t.remove.run({ postId: post.postId }))).toBe('removed');

    expect(await t.row(post.postId)).toBeUndefined();
    expect(t.deleted).toEqual([]);
    expect(t.waiting).toEqual([]);
  });

  it('対応表に行が無ければ何もしない', async () => {
    const t = setup();
    const post = t.addPost();
    expect(await run(t.remove.run({ postId: post.postId }))).toBe('noop');
    expect(t.deleted).toEqual([]);
  });
});

describe('RetryBlueskyCrosspostsUseCase', () => {
  const insertAged = (
    t: ReturnType<typeof setup>,
    postId: string,
    status: 'pending' | 'failed',
    createdAt: number,
    attempts = 0,
  ) =>
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    ).run(postId, t.actor.userId, status, attempts, createdAt, createdAt);

  it('再送でも失敗したら attempts を増やし、消えた投稿の行は消す', async () => {
    const t = setup();
    t.behavior.createRecord = () => Result.err(failure('createRecord failed: status 502'));
    const failing = t.addPost();
    insertAged(t, failing.postId, 'failed', NOW - 60 * 60_000, 1);
    const goneId = '00000000-0000-4000-8000-0000000000ff';
    insertAged(t, goneId, 'pending', NOW - 60 * 60_000);

    const summary = await run(t.retry.run());

    expect(summary).toMatchObject({ failed: 1, gone: 1 });
    expect(await t.row(failing.postId)).toMatchObject({ status: 'failed', attempts: 2 });
    expect(await t.row(goneId)).toBeUndefined();
  });
});

describe('送信の回数制限と重複投稿の防止', () => {
  const insertRow = (
    t: ReturnType<typeof setup>,
    postId: string,
    status: 'pending' | 'failed' | 'deleting',
    attempts: number,
    createdAt: number,
    refs: { uri: string; cid: string; rkey: string } | undefined = undefined,
  ) =>
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,uri,cid,rkey,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?)',
    ).run(
      postId,
      t.actor.userId,
      status,
      attempts,
      refs?.uri ?? null,
      refs?.cid ?? null,
      refs?.rkey ?? null,
      createdAt,
      createdAt,
    );

  it('送信を始める前に attempts を 1 増やして保存する', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    const seen: unknown[] = [];
    t.behavior.createRecord = () => {
      seen.push(
        t.sqlite.prepare('SELECT status, attempts FROM bluesky_crossposts WHERE postId = ?').get(post.postId),
      );
      return Result.ok({ uri: 'at://did:plc:abc/app.bsky.feed.post/3k0', cid: 'c', rkey: '3k0' });
    };

    await t.flush();

    expect(seen).toEqual([{ status: 'pending', attempts: 1 }]);
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent', attempts: 1 });
  });

  it('途中で止まった pending は attempts が上限に達するまでしか再送しない', async () => {
    const t = setup();
    const post = t.addPost();
    insertRow(t, post.postId, 'pending', 0, NOW - 60 * 60_000);
    t.behavior.createRecord = () => {
      throw new Error('stalled');
    };

    for (let i = 0; i < 5; i += 1) await run(t.retry.run());

    expect(await t.row(post.postId)).toMatchObject({ status: 'failed', attempts: 3 });
    expect(t.rkeys).toHaveLength(1);
  });

  it('postId と createdAt から決まる rkey を createRecord に渡す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.rkeys).toEqual([blueskyRkeyOf({ postId: post.postId, createdAt: Instant.orThrow(CREATED_AT) })]);
  });

  it('rkey が衝突して createRecord が失敗しても、getRecord で見つかれば sent にする', async () => {
    const t = setup();
    const post = t.addPost();
    t.behavior.createRecord = () => Result.err(failure('createRecord failed: status 400 InvalidRequest'));
    t.behavior.getRecord = (rkey) =>
      Result.ok({ uri: `at://did:plc:abc/app.bsky.feed.post/${rkey}`, cid: 'bafyexisting', rkey });
    await run(t.schedule.run({ postId: post.postId }));

    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({
      status: 'sent',
      uri: `at://did:plc:abc/app.bsky.feed.post/${t.rkeys[0]}`,
      cid: 'bafyexisting',
      rkey: t.rkeys[0],
      lastError: null,
    });
  });
});

describe('Bluesky 側で消された投稿を送り直さない', () => {
  const notFound: BlueskyClientError = {
    type: 'BlueskyClientError',
    kind: 'http',
    message: 'getRecord failed: status 400 RecordNotFound',
    status: 400,
    code: 'RecordNotFound',
  };
  const rkeyOf = (postId: PostId) => blueskyRkeyOf({ postId, createdAt: Instant.orThrow(CREATED_AT) });
  /** 作成を頼んだあと、結果を残せずに試行が終わった行 */
  const insertInterrupted = (t: ReturnType<typeof setup>, postId: PostId) =>
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,rkey,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)',
    ).run(postId, t.actor.userId, 'pending', 1, rkeyOf(postId), NOW - 60 * 60_000, NOW - 60 * 60_000);

  it('作成を頼んだまま止まった行は、Bluesky 側にレコードが無ければ作り直さず、以後も再送しない', async () => {
    const t = setup();
    const post = t.addPost();
    insertInterrupted(t, post.postId);
    t.behavior.getRecord = () => Result.err(notFound);

    const summaries = [await run(t.retry.run()), await run(t.retry.run())];

    expect(summaries).toMatchObject([{ skipped: 1 }, { skipped: 0, sent: 0 }]);
    expect(t.created).toHaveLength(0);
    expect(await t.row(post.postId)).toMatchObject({
      status: 'skipped',
      skipReason: 'deleted_on_bluesky',
      rkey: null,
    });
  });

  it('作成を頼んだまま止まった行は、Bluesky 側にレコードが残っていれば作り直さずに sent にする', async () => {
    const t = setup();
    const post = t.addPost();
    insertInterrupted(t, post.postId);
    t.behavior.getRecord = (rkey) =>
      Result.ok({ uri: `at://did:plc:abc/app.bsky.feed.post/${rkey}`, cid: 'bafyexisting', rkey });

    await run(t.retry.run());

    expect(t.created).toHaveLength(0);
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent', rkey: rkeyOf(post.postId) });
  });

  it('Bluesky 側を確かめられない間は、作り直さずに failed のまま次の試行を待つ', async () => {
    const t = setup();
    const post = t.addPost();
    insertInterrupted(t, post.postId);
    t.behavior.getRecord = () => Result.err({ ...notFound, kind: 'network', status: undefined, code: undefined });

    await run(t.retry.run());

    expect(t.created).toHaveLength(0);
    expect(await t.row(post.postId)).toMatchObject({ status: 'failed', attempts: 2, rkey: rkeyOf(post.postId) });
  });

  it('失敗の応答を受け取った送信は、次の試行でそのまま送り直す', async () => {
    const t = setup();
    const post = t.addPost();
    t.behavior.createRecord = () => Result.err(failure('createRecord failed: status 502'));
    t.behavior.getRecord = () => Result.err(notFound);
    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();
    t.behavior.createRecord = (_record, rkey) =>
      Result.ok({ uri: `at://did:plc:abc/app.bsky.feed.post/${rkey}`, cid: 'bafyretried', rkey });

    await run(t.retry.run());

    expect(await t.row(post.postId)).toMatchObject({ status: 'sent', cid: 'bafyretried', attempts: 2 });
  });

  it('作成を頼んだまま止まった行の投稿を消すと、Bluesky 側のレコードも消しに行く', async () => {
    const t = setup();
    const post = t.addPost();
    insertInterrupted(t, post.postId);

    expect(await run(t.remove.run({ postId: post.postId }))).toBe('deleting');
    await t.flush();

    expect(t.deleted).toEqual([rkeyOf(post.postId)]);
    expect(await t.row(post.postId)).toBeUndefined();
  });
});

describe('送信中の削除と、削除の再試行', () => {
  const sentRefs = { uri: 'at://did:plc:abc/app.bsky.feed.post/3kdel', cid: 'bafydel', rkey: '3kdel' };
  const insertDeleting = (t: ReturnType<typeof setup>, postId: string, attempts: number) =>
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,uri,cid,rkey,lastError,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run(
      postId,
      t.actor.userId,
      'deleting',
      attempts,
      sentRefs.uri,
      sentRefs.cid,
      sentRefs.rkey,
      'deleteRecord failed: status 500',
      NOW - 60 * 60_000,
      NOW - 60 * 60_000,
    );

  it('送信中に行が消されたら、作った record をその場で deleteRecord し、行を作り直さない', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    t.behavior.createRecord = () => {
      t.sqlite.prepare('DELETE FROM bluesky_crossposts WHERE postId = ?').run(post.postId);
      return Result.ok({ uri: 'at://did:plc:abc/app.bsky.feed.post/3kmid', cid: 'bafymid', rkey: '3kmid' });
    };

    await t.flush();

    expect(t.deleted).toEqual(['3kmid']);
    expect(await t.row(post.postId)).toBeUndefined();
  });

  it('送信中に投稿が消されたら、作った record を deleteRecord し、行も消す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    t.behavior.createRecord = () => {
      t.sqlite.exec('PRAGMA foreign_keys=OFF');
      t.sqlite.prepare('DELETE FROM local_posts WHERE postId = ?').run(post.postId);
      t.sqlite.prepare('DELETE FROM timeline_items WHERE postId = ?').run(post.postId);
      t.sqlite.prepare('DELETE FROM posts WHERE postId = ?').run(post.postId);
      return Result.ok({ uri: 'at://did:plc:abc/app.bsky.feed.post/3kmid', cid: 'bafymid', rkey: '3kmid' });
    };

    await t.flush();

    expect(t.deleted).toEqual(['3kmid']);
    expect(await t.row(post.postId)).toBeUndefined();
  });

  it('その場の deleteRecord が失敗したら、uri と rkey を持つ deleting の行に残し、再試行で消す', async () => {
    const t = setup();
    const post = t.addPost();
    await run(t.schedule.run({ postId: post.postId }));
    t.behavior.createRecord = () => {
      t.sqlite.exec('PRAGMA foreign_keys=OFF');
      t.sqlite.prepare('DELETE FROM local_posts WHERE postId = ?').run(post.postId);
      t.sqlite.prepare('DELETE FROM timeline_items WHERE postId = ?').run(post.postId);
      t.sqlite.prepare('DELETE FROM posts WHERE postId = ?').run(post.postId);
      return Result.ok({ uri: 'at://did:plc:abc/app.bsky.feed.post/3kmid', cid: 'bafymid', rkey: '3kmid' });
    };
    t.behavior.deleteRecord = () => Result.err(failure('deleteRecord failed: status 503'));

    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({
      status: 'deleting',
      uri: 'at://did:plc:abc/app.bsky.feed.post/3kmid',
      cid: 'bafymid',
      rkey: '3kmid',
      attempts: 1,
      lastError: 'deleteRecord failed: status 503',
    });

    t.behavior.deleteRecord = () => Result.ok(undefined);
    t.sqlite.prepare('UPDATE bluesky_crossposts SET createdAt = 0 WHERE postId = ?').run(post.postId);
    const summary = await run(t.retry.run());

    expect(summary).toMatchObject({ deleted: 1, deleteFailed: 0 });
    expect(t.deleted).toEqual(['3kmid', '3kmid']);
    expect(await t.row(post.postId)).toBeUndefined();
  });

  it('retry は attempts が 5 未満の deleting の行に deleteRecord を再試行し、成功したら行を消す', async () => {
    const t = setup();
    const post = t.addPost();
    insertDeleting(t, post.postId, 2);

    const summary = await run(t.retry.run());

    expect(summary).toMatchObject({ deleted: 1, deleteFailed: 0, sent: 0 });
    expect(t.deleted).toEqual(['3kdel']);
    expect(await t.row(post.postId)).toBeUndefined();
  });

  it('再試行の deleteRecord が失敗したら deleting のまま attempts を増やし、5 回で止める', async () => {
    const t = setup();
    const post = t.addPost();
    insertDeleting(t, post.postId, 3);
    t.behavior.deleteRecord = () => Result.err(failure('deleteRecord failed: status 500'));

    expect(await run(t.retry.run())).toMatchObject({ deleted: 0, deleteFailed: 1 });
    expect(await t.row(post.postId)).toMatchObject({ status: 'deleting', attempts: 4 });
    expect(await run(t.retry.run())).toMatchObject({ deleteFailed: 1 });
    expect(await t.row(post.postId)).toMatchObject({ status: 'deleting', attempts: 5 });
    expect(await run(t.retry.run())).toMatchObject({ deleted: 0, deleteFailed: 0 });
    expect(t.deleted).toEqual(['3kdel', '3kdel']);
  });

  it('send は deleting の行には触れない', async () => {
    const t = setup();
    const post = t.addPost();
    insertDeleting(t, post.postId, 1);

    expect(await run(t.send.run({ postId: post.postId }))).toBe('noop');
    expect(t.rkeys).toEqual([]);
    expect(await t.row(post.postId)).toMatchObject({ status: 'deleting', attempts: 1 });
  });
});

describe('スレッドの 2 件目以降', () => {
  const insertRow = (
    t: ReturnType<typeof setup>,
    postId: string,
    status: 'pending' | 'failed',
    attempts: number,
    createdAt: number,
  ) =>
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    ).run(postId, t.actor.userId, status, attempts, createdAt, createdAt);

  it.each(
    [
      ['pending', 0],
      ['failed', 2],
    ] as const,
  )('親が %s (attempts %i) なら、子は skipped にせず pending に置く', async (status, attempts) => {
    const t = setup();
    const parent = t.addPost({ content: '<p>親</p>' });
    insertRow(t, parent.postId, status, attempts, NOW);
    const child = t.addPost({ content: '<p>子</p>', inReplyToUri: parent.uri });

    expect(await run(t.schedule.run({ postId: child.postId }))).toBe('pending');

    expect(await t.row(child.postId)).toMatchObject({ status: 'pending', skipReason: null, attempts: 0 });
  });

  it('親が上限に達した failed なら、子は reply_to_unsent で skipped にする', async () => {
    const t = setup();
    const parent = t.addPost({ content: '<p>親</p>' });
    insertRow(t, parent.postId, 'failed', 3, NOW);
    const child = t.addPost({ content: '<p>子</p>', inReplyToUri: parent.uri });

    expect(await run(t.schedule.run({ postId: child.postId }))).toBe('skipped');

    expect(await t.row(child.postId)).toMatchObject({ status: 'skipped', skipReason: 'reply_to_unsent' });
  });

  it('親がまだ送られていない間、send は子を pending のまま、attempts を増やさず何もしない', async () => {
    const t = setup();
    const parent = t.addPost({ content: '<p>親</p>' });
    insertRow(t, parent.postId, 'pending', 0, NOW);
    const child = t.addPost({ content: '<p>子</p>', inReplyToUri: parent.uri });
    await run(t.schedule.run({ postId: child.postId }));

    await t.flush();

    expect(await t.row(child.postId)).toMatchObject({ status: 'pending', attempts: 0 });
    expect(t.rkeys).toEqual([]);
  });

  it('send の時点で親が skipped なら、子は reply_to_unsent で skipped にする', async () => {
    const t = setup();
    const parent = t.addPost({ content: '<p>親</p>' });
    insertRow(t, parent.postId, 'pending', 0, NOW);
    const child = t.addPost({ content: '<p>子</p>', inReplyToUri: parent.uri });
    await run(t.schedule.run({ postId: child.postId }));
    t.sqlite.prepare('UPDATE bluesky_crossposts SET status = \'skipped\' WHERE postId = ?').run(parent.postId);

    await t.flush();

    expect(await t.row(child.postId)).toMatchObject({ status: 'skipped', skipReason: 'reply_to_unsent' });
  });

  it('retry は古い順に処理するので、親が送られた同じ回で子も親への返信として送られる', async () => {
    const t = setup();
    const parent = t.addPost({ content: '<p>親</p>' });
    const child = t.addPost({ content: '<p>子</p>', inReplyToUri: parent.uri });
    const grandchild = t.addPost({ content: '<p>孫</p>', inReplyToUri: child.uri });
    insertRow(t, parent.postId, 'pending', 0, NOW - 90 * 60_000);
    insertRow(t, child.postId, 'pending', 0, NOW - 80 * 60_000);
    insertRow(t, grandchild.postId, 'pending', 0, NOW - 70 * 60_000);

    const summary = await run(t.retry.run());

    expect(summary).toMatchObject({ sent: 3, noop: 0 });
    const parentRef = { uri: 'at://did:plc:abc/app.bsky.feed.post/3k0', cid: 'bafycid0' };
    expect(t.created[1]?.reply).toEqual({ root: parentRef, parent: parentRef });
    expect(t.created[2]?.reply).toEqual({
      root: parentRef,
      parent: { uri: 'at://did:plc:abc/app.bsky.feed.post/3k1', cid: 'bafycid1' },
    });
    expect(await t.row(child.postId)).toMatchObject({ status: 'sent', attempts: 1, rootUri: parentRef.uri });
  });
});

describe('自分の投稿の引用', () => {
  const insertRow = (
    t: ReturnType<typeof setup>,
    postId: string,
    status: 'pending' | 'skipped' | 'failed',
    attempts = 0,
  ) =>
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    ).run(postId, t.actor.userId, status, attempts, NOW, NOW);
  const quotedRef = { uri: 'at://did:plc:abc/app.bsky.feed.post/3k0', cid: 'bafycid0' };

  it('引用元が sent なら、embed.record を付け、RE: の段落を本文から取り除いて送る', async () => {
    const t = setup();
    const quoted = t.addPost({ content: '<p>元</p>' });
    insertRow(t, quoted.postId, 'pending');
    await run(t.send.run({ postId: quoted.postId }));
    const post = t.addPost({ content: '<p>引用</p>', quoteUri: quoted.uri });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created).toHaveLength(2);
    expect(t.created[1]?.text).toBe('引用');
    expect(t.created[1]?.embed).toEqual({ $type: 'app.bsky.embed.record', record: quotedRef });
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent' });
  });

  it('引用元が pending の間、send は引用投稿を pending のまま、attempts を増やさず何もしない', async () => {
    const t = setup();
    const quoted = t.addPost({ content: '<p>元</p>' });
    insertRow(t, quoted.postId, 'pending');
    const post = t.addPost({ quoteUri: quoted.uri });

    expect(await run(t.schedule.run({ postId: post.postId }))).toBe('pending');
    await t.flush();

    expect(await t.row(post.postId)).toMatchObject({ status: 'pending', attempts: 0 });
    expect(t.created).toEqual([]);
  });

  it('引用元が skipped なら、RE: のリンクのまま embed なしで送る', async () => {
    const t = setup();
    const quoted = t.addPost({ content: '<p>元</p>', visibility: 'unlisted' });
    insertRow(t, quoted.postId, 'skipped');
    const post = t.addPost({ quoteUri: quoted.uri });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created).toHaveLength(1);
    expect(t.created[0]?.text).toBe(`引用\n\nRE: ${quoted.uri}`);
    expect(t.created[0]).not.toHaveProperty('embed');
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent' });
  });

  it('CW 付きの引用投稿は、引用元が pending でも待たずに embed なしで送る', async () => {
    const t = setup();
    const quoted = t.addPost({ content: '<p>元</p>' });
    insertRow(t, quoted.postId, 'pending');
    const post = t.addPost({ quoteUri: quoted.uri, summary: '注意' });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created).toHaveLength(1);
    expect(t.created[0]?.text).toBe(`注意\n${SEED_ORIGIN}/users/kosui/posts/${post.postId}`);
    expect(t.created[0]).not.toHaveProperty('embed');
    expect(await t.row(post.postId)).toMatchObject({ status: 'sent' });
  });

  it('他人の投稿を引用したときは、従来どおり RE: のリンクのまま embed なしで送る', async () => {
    const t = setup();
    const remoteActor = t.seed.addRemoteActor('alice');
    const remote = t.seed.addRemotePost(remoteActor, CREATED_AT, { content: '<p>他人</p>' });
    const post = t.addPost({ quoteUri: remote.uri });

    await run(t.schedule.run({ postId: post.postId }));
    await t.flush();

    expect(t.created).toHaveLength(1);
    expect(t.created[0]?.text).toBe(`引用\n\nRE: ${remote.uri}`);
    expect(t.created[0]).not.toHaveProperty('embed');
  });
});

describe('投稿者ごとの Bluesky アカウント', () => {
  it('Bluesky をつないでいない投稿者の投稿は、crosspost の行を作らず noop にする', async () => {
    const t = setup();
    t.linked.delete(t.otherActor.userId);
    const post = t.addPost({ author: t.otherActor });

    expect(await run(t.schedule.run({ postId: post.postId }))).toBe('noop');
    await t.flush();

    expect(await t.row(post.postId)).toBeUndefined();
    expect(t.created).toEqual([]);
    expect(t.other.created).toEqual([]);
  });

  it('send は、それぞれの投稿者の Bluesky アカウントに送る', async () => {
    const t = setup();
    const mine = t.addPost({ content: '<p>kosui</p>' });
    const theirs = t.addPost({ content: '<p>alice</p>', author: t.otherActor });

    await run(t.schedule.run({ postId: mine.postId }));
    await run(t.schedule.run({ postId: theirs.postId }));
    await t.flush();

    expect(t.created.map((record) => record.text)).toEqual(['kosui']);
    expect(t.other.created.map((record) => record.text)).toEqual(['alice']);
    expect(await t.row(theirs.postId)).toMatchObject({ status: 'sent', userId: t.otherActor.userId });
  });

  it('retry は、それぞれの行の投稿者の Bluesky アカウントで再送する', async () => {
    const t = setup();
    const mine = t.addPost({ content: '<p>kosui</p>' });
    const theirs = t.addPost({ content: '<p>alice</p>', author: t.otherActor });
    const insert = t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,createdAt,updatedAt) VALUES (?,?,?,?,?,?)',
    );
    insert.run(mine.postId, t.actor.userId, 'failed', 1, NOW - 60 * 60_000, NOW - 60 * 60_000);
    insert.run(theirs.postId, t.otherActor.userId, 'failed', 1, NOW - 60 * 60_000, NOW - 60 * 60_000);

    await run(t.retry.run());

    expect(t.created.map((record) => record.text)).toEqual(['kosui']);
    expect(t.other.created.map((record) => record.text)).toEqual(['alice']);
  });

  it('remove は、投稿者の Bluesky アカウントから消し、ほかの人のアカウントには触れない', async () => {
    const t = setup();
    const theirs = t.addPost({ author: t.otherActor });
    await run(t.schedule.run({ postId: theirs.postId }));
    await t.flush();

    await run(t.remove.run({ postId: theirs.postId }));
    await t.flush();

    expect(t.other.deleted).toEqual(['3k0']);
    expect(t.deleted).toEqual([]);
    expect(await t.row(theirs.postId)).toBeUndefined();
  });

  it('retry の削除の再試行も、行の投稿者の Bluesky アカウントで消す', async () => {
    const t = setup();
    const theirs = t.addPost({ author: t.otherActor });
    t.sqlite.prepare(
      'INSERT INTO bluesky_crossposts(postId,userId,status,attempts,uri,cid,rkey,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?)',
    ).run(
      theirs.postId,
      t.otherActor.userId,
      'deleting',
      1,
      'at://did:plc:alice/app.bsky.feed.post/3kdel',
      'bafydel',
      '3kdel',
      NOW - 60 * 60_000,
      NOW - 60 * 60_000,
    );

    await run(t.retry.run());

    expect(t.other.deleted).toEqual(['3kdel']);
    expect(t.deleted).toEqual([]);
    expect(await t.row(theirs.postId)).toBeUndefined();
  });
});

describe('createBlueskyThumbnailFetcher', () => {
  const fetcherFor = (response: Response | Error) =>
    createBlueskyThumbnailFetcher({
      origin: 'https://iori.example.invalid',
      fetch: vi.fn(async () => {
        if (response instanceof Error) throw response;
        return response;
      }) as unknown as typeof fetch,
    });
  const image = (size: number, type = 'image/png') =>
    new Response(new Uint8Array(size), { status: 200, headers: { 'content-type': type } });

  it('画像を取得して bytes と mimeType を返す', async () => {
    expect(await fetcherFor(image(10, 'image/jpeg; charset=binary')).fetch('https://example.com/a.jpg')).toEqual({
      bytes: new Uint8Array(10),
      mimeType: 'image/jpeg',
    });
  });

  it.each([
    ['1,000,000 bytes を超える', image(1_000_001)],
    ['画像でない', new Response('x', { status: 200, headers: { 'content-type': 'text/html' } })],
    ['404', new Response('x', { status: 404, headers: { 'content-type': 'image/png' } })],
    ['接続できない', new Error('network')],
  ])('%s ときは undefined を返す', async (_name, response) => {
    expect(await fetcherFor(response).fetch('https://example.com/a.png')).toBeUndefined();
  });

  it('Content-Length なしで上限を超えるストリームは途中で中断して undefined を返す', async () => {
    const cancel = vi.fn();
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        pulls += 1;
        controller.enqueue(new Uint8Array(400_000));
      },
      cancel,
    });
    const response = new Response(stream, { status: 200, headers: { 'content-type': 'image/png' } });
    expect(await fetcherFor(response).fetch('https://example.com/a.png')).toBeUndefined();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(pulls).toBeLessThan(10);
  });

  it('リダイレクトを追わず、3xx は thumb なしとして扱う', async () => {
    const fetchStub = vi.fn(async () =>
      new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/a.png', 'content-type': 'image/png' } })
    );
    const fetcher = createBlueskyThumbnailFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchStub as unknown as typeof fetch,
    });

    expect(await fetcher.fetch('https://example.com/a.png')).toBeUndefined();
    expect(fetchStub).toHaveBeenCalledWith(
      'https://example.com/a.png',
      expect.objectContaining({ redirect: 'manual' }),
    );
  });

  it.each(['http://example.com/a.png', 'https://localhost/a.png', 'https://127.0.0.1/a.png', 'not a url'])(
    '%s は取得しない',
    async (url) => {
      const fetchStub = vi.fn();
      const fetcher = createBlueskyThumbnailFetcher({
        origin: 'https://iori.example.invalid',
        fetch: fetchStub as unknown as typeof fetch,
      });
      expect(await fetcher.fetch(url)).toBeUndefined();
      expect(fetchStub).not.toHaveBeenCalled();
    },
  );
});
