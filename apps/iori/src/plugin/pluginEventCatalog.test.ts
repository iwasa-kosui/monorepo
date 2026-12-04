import { pluginEventNames } from '@iwasa-kosui/iori-plugin-api';
import { describe, expect, it } from 'vitest';

import { ARCHIVE_PLAIN_EVENT_NAMES } from '../domain/domainEvent/domainEventArchive.ts';
import {
  domainEventNamesOf,
  parseFollowPayload,
  parsePostReactionPayload,
  parsePostReactionUndoPayload,
} from './pluginEventCatalog.ts';
import type { PluginEventRecord } from './pluginEventCursor.ts';

describe('プラグインのイベントのカタログ', () => {
  it('カタログの名前に対応するドメインイベントの名前はすべて、アーカイブで伏せ字にしない名前に含まれる', () => {
    const plain: readonly string[] = ARCHIVE_PLAIN_EVENT_NAMES;

    expect(domainEventNamesOf(pluginEventNames).filter((name) => !plain.includes(name))).toEqual([]);
  });

  it('受け取ったリポストのイベント名は、本人のリポストと同じドメインイベントの名前に読み替え、重複を除く', () => {
    expect(domainEventNamesOf(['repost.receivedRepostCreated', 'repost.receivedRepostDeleted'])).toEqual([
      'repost.repostCreated',
      'repost.repostDeleted',
    ]);
    expect(domainEventNamesOf(['repost.repostCreated', 'repost.receivedRepostCreated'])).toEqual([
      'repost.repostCreated',
    ]);
  });

  it('受け取ったいいねのイベント名は、リモートとローカルの2つのドメインイベントの名前に読み替え、本人のいいねの名前と重なる分は重複を除く', () => {
    expect(domainEventNamesOf(['like.receivedLikeCreated', 'like.receivedLikeDeleted'])).toEqual([
      'like.remoteLikeCreated',
      'like.localLikeCreated',
      'like.remoteLikeDeleted',
      'like.localLikeDeleted',
    ]);
    expect(domainEventNamesOf(['like.localLikeCreated', 'like.receivedLikeCreated'])).toEqual([
      'like.localLikeCreated',
      'like.remoteLikeCreated',
    ]);
  });

  it('フォローのイベント名は、行為をした側の名前も受け取った側の名前も同じドメインイベントの名前に読み替え、重複を除く。ブロックによる解除は読み替え先に含めない', () => {
    expect(domainEventNamesOf(['follow.localFollowRequested', 'follow.receivedFollowRequested'])).toEqual([
      'follow.followRequested',
    ]);
    expect(domainEventNamesOf(['follow.localFollowAccepted', 'follow.receivedFollowRejected'])).toEqual([
      'follow.followAccepted',
      'follow.followRejected',
    ]);
    expect(domainEventNamesOf(['follow.localFollowUndone', 'follow.receivedFollowUndone'])).toEqual([
      'follow.undoFollowingProcessed',
    ]);
    expect(domainEventNamesOf(pluginEventNames)).not.toContain('follow.followRemovedByBlock');
  });
});

describe('フォローの payload の読み取り', () => {
  const followerId = '00000000-0000-4000-8000-000000000001';
  const followingId = '00000000-0000-4000-8000-000000000002';
  const recordOf = (payload: unknown): PluginEventRecord => ({
    eventId: 'e1',
    aggregateId: '{}',
    eventName: 'follow.followRequested',
    eventPayload: typeof payload === 'string' || payload === null ? payload : JSON.stringify(payload),
    occurredAt: 0,
  });

  it('フォローの payload から、フォローする側とされる側のアクターの ID だけを読む', () => {
    expect(parseFollowPayload(recordOf({ followerId, followingId, extra: 1 }))).toEqual({ followerId, followingId });
  });

  it.each([
    ['payload が無い', recordOf(null)],
    ['JSON ではない', recordOf('{')],
    ['フォローされる側が無い', recordOf({ followerId })],
    ['フォローする側が UUID ではない', recordOf({ followerId: 'x', followingId })],
  ])('読めない payload は undefined を返す: %s', (_name, record) => {
    expect(parseFollowPayload(record)).toBeUndefined();
  });
});

describe('いいねとリポストの payload の読み取り', () => {
  const actorId = '00000000-0000-4000-8000-000000000001';
  const postId = '00000000-0000-4000-8000-000000000002';
  const recordOf = (eventName: string, payload: unknown): PluginEventRecord => ({
    eventId: 'e1',
    aggregateId: '{}',
    eventName,
    eventPayload: typeof payload === 'string' || payload === null ? payload : JSON.stringify(payload),
    occurredAt: 0,
  });

  it('いいねとリポストの payload から、アクターと投稿の ID だけを読む', () => {
    const like = recordOf('like.localLikeCreated', { type: 'local', likeId: 'x', actorId, postId });
    const repost = recordOf('repost.repostCreated', { repostId: 'x', actorId, postId, announceActivityUri: null });

    expect([parsePostReactionPayload(like), parsePostReactionPayload(repost)]).toEqual([
      { actorId, postId },
      { actorId, postId },
    ]);
  });

  it.each([
    ['payload が無い', recordOf('repost.repostCreated', null)],
    ['JSON ではない', recordOf('repost.repostCreated', '{')],
    ['アクターの ID が無い', recordOf('repost.repostCreated', { postId })],
    ['投稿の ID が UUID ではない', recordOf('repost.repostCreated', { actorId, postId: 'x' })],
    ['リモートのいいね', recordOf('like.localLikeCreated', { type: 'remote', actorId, postId })],
    ['type が無いいいね', recordOf('like.localLikeCreated', { actorId, postId })],
    ['type が local の like.remoteLikeCreated', recordOf('like.remoteLikeCreated', { type: 'local', actorId, postId })],
    ['type が無い like.remoteLikeCreated', recordOf('like.remoteLikeCreated', { actorId, postId })],
  ])('読めない payload は undefined を返す: %s', (_name, record) => {
    expect(parsePostReactionPayload(record)).toBeUndefined();
  });

  it('like.remoteLikeCreated の payload は、type が remote のときだけ、アクターと投稿の ID を読む', () => {
    const like = recordOf('like.remoteLikeCreated', {
      type: 'remote',
      likeId: 'x',
      actorId,
      postId,
      likeActivityUri: 'https://remote.example/likes/1',
    });

    expect(parsePostReactionPayload(like)).toEqual({ actorId, postId });
  });
});

describe('いいねとリポストの取り消しの payload の読み取り', () => {
  const actorId = '00000000-0000-4000-8000-000000000001';
  const postId = '00000000-0000-4000-8000-000000000002';
  const recordOf = (eventName: string, payload: unknown): PluginEventRecord => ({
    eventId: 'e1',
    aggregateId: '{}',
    eventName,
    eventPayload: typeof payload === 'string' || payload === null ? payload : JSON.stringify(payload),
    occurredAt: 0,
  });

  it('いいねとリポストの取り消しの payload から、アクターと投稿の ID だけを読む', () => {
    const like = recordOf('like.localLikeDeleted', { likeId: 'x', actorId, postId });
    const repost = recordOf('repost.repostDeleted', { repostId: 'x', actorId, postId });

    expect([parsePostReactionUndoPayload(like), parsePostReactionUndoPayload(repost)]).toEqual([
      { actorId, postId },
      { actorId, postId },
    ]);
  });

  it.each([
    ['payload が無い', recordOf('repost.repostDeleted', null)],
    ['JSON ではない', recordOf('repost.repostDeleted', '{')],
    ['項目の無い古い行', recordOf('like.localLikeDeleted', { likeId: 'x' })],
    ['アクターの ID が UUID ではない', recordOf('like.localLikeDeleted', { actorId: 'x', postId })],
    ['投稿の ID が無い', recordOf('repost.repostDeleted', { repostId: 'x', actorId })],
    [
      '足した項目が無い古い like.remoteLikeDeleted',
      recordOf('like.remoteLikeDeleted', { likeId: 'x', likeActivityUri: 'https://remote.example/likes/1' }),
    ],
  ])('読めない payload は undefined を返す: %s', (_name, record) => {
    expect(parsePostReactionUndoPayload(record)).toBeUndefined();
  });
});
