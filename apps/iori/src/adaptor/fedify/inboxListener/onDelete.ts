import type { InboxContext } from '@fedify/fedify';
import type { Delete } from '@fedify/vocab';
import { getLogger } from '@logtape/logtape';

import {
  Bookmark,
  type BookmarkDeletedStore,
  type BookmarksResolverByPostId,
} from '../../../domain/bookmark/bookmark.ts';
import {
  EmojiReact,
  type EmojiReactDeletedStore,
  type EmojiReactsResolverByPostId,
} from '../../../domain/emojiReact/emojiReact.ts';
import {
  FederatedTimelineItem,
  type FederatedTimelineItemDeletedStore,
  type FederatedTimelineItemsResolverByPostId,
} from '../../../domain/federatedTimeline/federatedTimelineItem.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import {
  Like,
  type LikesResolverByPostId,
  type LocalLikeDeletedStore,
  type RemoteLikeDeletedStore,
} from '../../../domain/like/like.ts';
import type {
  EmojiReactNotificationDeletedStore,
  EmojiReactNotificationsResolverByPostId,
  LikeNotificationDeletedStore,
  LikeNotificationsResolverByPostId,
  MentionNotificationDeletedStore,
  MentionNotificationsResolverByMentionPostId,
  ReplyNotificationDeletedStore,
  ReplyNotificationsResolverByOriginalPostId,
  ReplyNotificationsResolverByReplyPostId,
} from '../../../domain/notification/notification.ts';
import { Notification } from '../../../domain/notification/notification.ts';
import { Post, type PostDeletedStore, type PostResolverByUri } from '../../../domain/post/post.ts';
import { Repost, type RepostDeletedStore, type RepostsResolverByPostId } from '../../../domain/repost/repost.ts';
import {
  TimelineItem,
  type TimelineItemDeletedStore,
  type TimelineItemsResolverByPostId,
} from '../../../domain/timeline/timelineItem.ts';
import { settleAll } from '../../../helper/settleAll.ts';
import type { ActorResolverById } from '../../d1/actor/actorResolverById.ts';

export type OnDeleteDeps = Readonly<{
  remotePostResolverByUri: PostResolverByUri;
  actorResolverById: ActorResolverById;
  timelineItemsResolverByPostId: TimelineItemsResolverByPostId;
  likeNotificationsResolverByPostId: LikeNotificationsResolverByPostId;
  emojiReactNotificationsResolverByPostId: EmojiReactNotificationsResolverByPostId;
  replyNotificationsResolverByReplyPostId: ReplyNotificationsResolverByReplyPostId;
  replyNotificationsResolverByOriginalPostId: ReplyNotificationsResolverByOriginalPostId;
  mentionNotificationsResolverByMentionPostId?: MentionNotificationsResolverByMentionPostId;
  repostsResolverByPostId: RepostsResolverByPostId;
  likesResolverByPostId: LikesResolverByPostId;
  emojiReactsResolverByPostId: EmojiReactsResolverByPostId;
  bookmarksResolverByPostId?: BookmarksResolverByPostId;
  federatedTimelineItemsResolverByPostId: FederatedTimelineItemsResolverByPostId;
  timelineItemDeletedStore: TimelineItemDeletedStore;
  likeNotificationDeletedStore: LikeNotificationDeletedStore;
  emojiReactNotificationDeletedStore: EmojiReactNotificationDeletedStore;
  replyNotificationDeletedStore: ReplyNotificationDeletedStore;
  mentionNotificationDeletedStore?: MentionNotificationDeletedStore;
  repostDeletedStore: RepostDeletedStore;
  localLikeDeletedStore: LocalLikeDeletedStore;
  remoteLikeDeletedStore: RemoteLikeDeletedStore;
  emojiReactDeletedStore: EmojiReactDeletedStore;
  bookmarkDeletedStore?: BookmarkDeletedStore;
  federatedTimelineItemDeletedStore: FederatedTimelineItemDeletedStore;
  postDeletedStore: PostDeletedStore;
}>;

export const createOnDelete = (deps: OnDeleteDeps) =>
async (
  ctx: InboxContext<unknown>,
  del: Delete,
): Promise<void> => {
  const logger = getLogger();

  const objectId = del.objectId;
  if (!objectId) {
    logger.warn('Delete activity has no object ID');
    return;
  }

  const objectUri = objectId.href;
  logger.info(`Received Delete activity for: ${objectUri}`);

  const senderId = del.actorId;
  if (!senderId || senderId.origin !== objectId.origin) {
    logger.warn(
      `Ignored Delete activity whose sender does not match the object origin: sender=${
        senderId?.href ?? 'none'
      } object=${objectUri}`,
    );
    return;
  }

  // Find the remote post
  const remotePostResult = await deps.remotePostResolverByUri.resolve({ uri: objectUri });
  if (!remotePostResult.ok) {
    throw new Error(`Failed to resolve the remote post for ${objectUri}: ${String(remotePostResult.err)}`);
  }
  const remotePost = remotePostResult.val;

  if (!remotePost) {
    logger.info(`No remote post found for URI: ${objectUri}`);
    return;
  }

  const actorResult = await deps.actorResolverById.resolve(remotePost.actorId);
  if (!actorResult.ok) {
    throw new Error(`Failed to resolve the author of ${objectUri}: ${String(actorResult.err)}`);
  }
  const author = actorResult.val;
  if (!author || author.uri !== senderId.href) {
    logger.warn(
      `Ignored Delete activity whose sender is not the author of the post: sender=${senderId.href} object=${objectUri}`,
    );
    return;
  }

  const postId = remotePost.postId;
  const now = Instant.now();

  // Resolve all related entities in parallel
  const [
    timelineItemsResult,
    likeNotificationsResult,
    emojiReactNotificationsResult,
    replyNotificationsByReplyPostResult,
    replyNotificationsByOriginalPostResult,
    mentionNotificationsResult,
    repostsResult,
    likesResult,
    emojiReactsResult,
    bookmarksResult,
    federatedTimelineItemsResult,
  ] = await Promise.all([
    deps.timelineItemsResolverByPostId.resolve({ postId }),
    deps.likeNotificationsResolverByPostId.resolve({ postId }),
    deps.emojiReactNotificationsResolverByPostId.resolve({ postId }),
    deps.replyNotificationsResolverByReplyPostId.resolve({ replyPostId: postId }),
    deps.replyNotificationsResolverByOriginalPostId.resolve({ originalPostId: postId }),
    deps.mentionNotificationsResolverByMentionPostId?.resolve({ mentionPostId: postId }),
    deps.repostsResolverByPostId.resolve({ postId }),
    deps.likesResolverByPostId.resolve({ postId }),
    deps.emojiReactsResolverByPostId.resolve({ postId }),
    deps.bookmarksResolverByPostId?.resolve({ postId }),
    deps.federatedTimelineItemsResolverByPostId.resolve({ postId }),
  ]);

  // Generate all delete events
  const timelineItemEvents = timelineItemsResult.ok
    ? timelineItemsResult.val.map((item) => TimelineItem.deleteTimelineItem(item.timelineItemId, now))
    : [];

  const likeNotificationEvents = likeNotificationsResult.ok
    ? likeNotificationsResult.val.map((n) => Notification.deleteLikeNotification(n, now))
    : [];

  const emojiReactNotificationEvents = emojiReactNotificationsResult.ok
    ? emojiReactNotificationsResult.val.map((n) => Notification.deleteEmojiReactNotification(n, now))
    : [];

  const replyNotificationEvents = [
    ...(replyNotificationsByReplyPostResult.ok
      ? replyNotificationsByReplyPostResult.val.map((n) => Notification.deleteReplyNotification(n, now))
      : []),
    ...(replyNotificationsByOriginalPostResult.ok
      ? replyNotificationsByOriginalPostResult.val.map((n) => Notification.deleteReplyNotification(n, now))
      : []),
  ];

  const mentionNotificationEvents = mentionNotificationsResult?.ok
    ? mentionNotificationsResult.val.map((n) => Notification.deleteMentionNotification(n, now))
    : [];

  const repostEvents = repostsResult.ok
    ? repostsResult.val.map((r) => Repost.deleteRepost(r, now))
    : [];

  const localLikeEvents = likesResult.ok
    ? likesResult.val.filter((like) => like.type === 'local').map((like) => Like.deleteLocalLike(like, now))
    : [];
  const remoteLikeEvents = likesResult.ok
    ? likesResult.val.filter((like) => like.type === 'remote').map((like) => Like.deleteRemoteLike(like, now))
    : [];
  const emojiReactEvents = emojiReactsResult.ok
    ? emojiReactsResult.val.map((reaction) => EmojiReact.deleteEmojiReact(reaction, now))
    : [];
  const bookmarkEvents = bookmarksResult?.ok
    ? bookmarksResult.val.map((bookmark) => Bookmark.deleteBookmark(bookmark, now))
    : [];
  const federatedTimelineItemEvents = federatedTimelineItemsResult.ok
    ? federatedTimelineItemsResult.val.map((item) =>
      FederatedTimelineItem.deleteFederatedTimelineItem(item.federatedTimelineItemId, now)
    )
    : [];

  // Store all events in batch (each store handles its own transaction)
  await settleAll([
    deps.timelineItemDeletedStore.store(...timelineItemEvents),
    deps.likeNotificationDeletedStore.store(...likeNotificationEvents),
    deps.emojiReactNotificationDeletedStore.store(...emojiReactNotificationEvents),
    deps.replyNotificationDeletedStore.store(...replyNotificationEvents),
    ...(deps.mentionNotificationDeletedStore
      ? [deps.mentionNotificationDeletedStore.store(...mentionNotificationEvents)]
      : []),
    deps.repostDeletedStore.store(...repostEvents),
    deps.localLikeDeletedStore.store(...localLikeEvents),
    deps.remoteLikeDeletedStore.store(...remoteLikeEvents),
    deps.emojiReactDeletedStore.store(...emojiReactEvents),
    ...(deps.bookmarkDeletedStore ? [deps.bookmarkDeletedStore.store(...bookmarkEvents)] : []),
    deps.federatedTimelineItemDeletedStore.store(...federatedTimelineItemEvents),
  ]);

  // Delete the post via event store
  const deleteEvent = Post.deletePost(now)(postId, {
    type: remotePost.type,
    actorId: remotePost.actorId,
    visibility: remotePost.visibility,
  });
  await deps.postDeletedStore.store(deleteEvent);

  logger.info(`Deleted remote post: ${remotePost.postId}`);
};
