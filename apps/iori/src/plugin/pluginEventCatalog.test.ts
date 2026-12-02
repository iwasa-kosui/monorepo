import { pluginEventNames } from '@iwasa-kosui/iori-plugin-api';
import { describe, expect, it } from 'vitest';

import { ARCHIVE_PLAIN_EVENT_NAMES } from '../domain/domainEvent/domainEventArchive.ts';
import { parsePostReactionPayload, parsePostReactionUndoPayload } from './pluginEventCatalog.ts';
import type { PluginEventRecord } from './pluginEventCursor.ts';

describe('プラグインのイベントのカタログ', () => {
  it('カタログの名前はすべて、アーカイブで伏せ字にしない名前に含まれる', () => {
    const plain: readonly string[] = ARCHIVE_PLAIN_EVENT_NAMES;

    expect(pluginEventNames.filter((name) => !plain.includes(name))).toEqual([]);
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
  ])('読めない payload は undefined を返す: %s', (_name, record) => {
    expect(parsePostReactionPayload(record)).toBeUndefined();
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
  ])('読めない payload は undefined を返す: %s', (_name, record) => {
    expect(parsePostReactionUndoPayload(record)).toBeUndefined();
  });
});
