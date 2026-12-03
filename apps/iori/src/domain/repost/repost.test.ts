import { describe, expect, it } from 'vitest';

import { ActorId } from '../actor/actorId.ts';
import { Instant } from '../instant/instant.ts';
import { PostId } from '../post/postId.ts';
import { Repost } from './repost.ts';
import { RepostId } from './repostId.ts';

describe('Repost.deleteRepost', () => {
  it('削除イベントの payload に、リポストの ID と、リポストをしたアクターと、リポストされた投稿の ID を入れる', () => {
    const repost = {
      repostId: RepostId.generate(),
      actorId: ActorId.generate(),
      postId: PostId.generate(),
      announceActivityUri: null,
    };

    const event = Repost.deleteRepost(repost, Instant.orThrow(1_000));

    expect(event.eventName).toBe('repost.repostDeleted');
    expect(event.eventPayload).toEqual({
      repostId: repost.repostId,
      actorId: repost.actorId,
      postId: repost.postId,
    });
  });
});
