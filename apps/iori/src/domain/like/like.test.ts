import { describe, expect, it } from 'vitest';

import { ActorId } from '../actor/actorId.ts';
import { Instant } from '../instant/instant.ts';
import { PostId } from '../post/postId.ts';
import { Like } from './like.ts';
import { LikeId } from './likeId.ts';

describe('Like.deleteLocalLike', () => {
  it('削除イベントの payload に、いいねの ID と、いいねをしたアクターと、いいねされた投稿の ID を入れる', () => {
    const like = {
      type: 'local',
      likeId: LikeId.generate(),
      actorId: ActorId.generate(),
      postId: PostId.generate(),
    } as const;

    const event = Like.deleteLocalLike(like, Instant.orThrow(1_000));

    expect(event.eventName).toBe('like.localLikeDeleted');
    expect(event.eventPayload).toEqual({ likeId: like.likeId, actorId: like.actorId, postId: like.postId });
  });
});

describe('Like.deleteRemoteLike', () => {
  it('削除イベントの payload に、いいねの ID と、いいねの Activity の URI と、いいねをしたアクターと、いいねされた投稿の ID を入れる', () => {
    const like = {
      type: 'remote',
      likeId: LikeId.generate(),
      actorId: ActorId.generate(),
      postId: PostId.generate(),
      likeActivityUri: 'https://misskey.example/likes/1',
    } as const;

    const event = Like.deleteRemoteLike(like, Instant.orThrow(1_000));

    expect(event.eventName).toBe('like.remoteLikeDeleted');
    expect(event.eventPayload).toEqual({
      likeId: like.likeId,
      likeActivityUri: like.likeActivityUri,
      actorId: like.actorId,
      postId: like.postId,
    });
  });
});
