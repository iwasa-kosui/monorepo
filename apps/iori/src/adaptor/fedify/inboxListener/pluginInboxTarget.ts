import type { InboxContext } from '@fedify/fedify';
import { Accept, type Activity, Announce, Delete, EmojiReact, Follow, Like, Reject, Undo } from '@fedify/vocab';

import type { ActorResolverByUri } from '../../../domain/actor/actor.ts';
import type { ActorId } from '../../../domain/actor/actorId.ts';
import type { FollowResolver } from '../../../domain/follow/follow.ts';
import type {
  PostResolver,
  PostResolverByUri,
  RemotePostRecipientsResolverByPostId,
} from '../../../domain/post/post.ts';
import { PostId } from '../../../domain/post/postId.ts';
import type { Visibility } from '../../../domain/post/visibility.ts';
import { summarizeError } from '../../../plugin/pluginInvocation.ts';
import type { ActorResolverById } from '../../d1/actor/actorResolverById.ts';
import { INSTANCE_ACTOR_IDENTIFIER } from '../sharedKeyDispatcher.ts';

type LocalActorTarget = Readonly<{ actorUri: string }>;

type DeletedPostTarget = Readonly<{
  deletedPost: Readonly<{ authorUri: string; visibility: Visibility | null; recipientActorUris: readonly string[] }>;
}>;

export type PluginInboxTarget =
  | LocalActorTarget
  | Readonly<{ actorId: ActorId; postVisibility: Visibility }>
  | DeletedPostTarget;

export type PluginInboxTargetDeps = Readonly<{
  origin: string;
  postResolver: PostResolver;
  actorResolverByUri: ActorResolverByUri;
  followResolver: FollowResolver;
  remotePostResolverByUri: PostResolverByUri;
  actorResolverById: ActorResolverById;
  remotePostRecipientsResolver: RemotePostRecipientsResolverByPostId;
}>;

class LocalObjectFetchRefused extends Error {}

const localActorOf = (ctx: InboxContext<unknown>, uri: URL | null): LocalActorTarget | undefined => {
  const parsed = ctx.parseUri(uri);
  return uri !== null && parsed?.type === 'actor' && parsed.identifier !== INSTANCE_ACTOR_IDENTIFIER
    ? { actorUri: uri.href }
    : undefined;
};

const localPostAuthorOf = async (
  deps: PluginInboxTargetDeps,
  ctx: InboxContext<unknown>,
  uri: URL | null,
): Promise<PluginInboxTarget | undefined> => {
  const parsed = ctx.parseUri(uri);
  if (parsed?.type !== 'object') return undefined;
  const postId = PostId.parse(parsed.values['id']);
  if (!postId.ok) return undefined;
  const post = (await deps.postResolver.resolve(postId.val)).val;
  return post?.type === 'local' ? { actorId: post.actorId, postVisibility: post.visibility } : undefined;
};

const objectOf = async (
  ctx: InboxContext<unknown>,
  activity: Accept | Reject | Undo,
  options: Readonly<{ crossOrigin: 'ignore' | 'trust'; refuseOrigin?: string }>,
) => {
  try {
    const loader = await ctx.getDocumentLoader({ identifier: ctx.recipient ?? INSTANCE_ACTOR_IDENTIFIER });
    const documentLoader: typeof loader = async (url, loadOptions) => {
      if (new URL(url).origin === options.refuseOrigin) throw new LocalObjectFetchRefused();
      return loader(url, loadOptions);
    };
    return await activity.getObject({ documentLoader, crossOrigin: options.crossOrigin });
  } catch (error) {
    if (error instanceof LocalObjectFetchRefused) return null;
    console.warn('iori plugin inbox: failed to resolve the object of the activity, the target skipped.', {
      activityId: activity.id?.href,
      error: summarizeError(error),
    });
    return null;
  }
};

const followedSenderTargetOf = async (
  deps: PluginInboxTargetDeps,
  ctx: InboxContext<unknown>,
  activity: Accept | Reject,
): Promise<LocalActorTarget | undefined> => {
  const object = await objectOf(ctx, activity, { crossOrigin: 'trust', refuseOrigin: new URL(deps.origin).origin });
  const senderUri = activity.actorId;
  if (!(object instanceof Follow) || senderUri === null || object.objectId?.href !== senderUri.href) return undefined;
  const target = localActorOf(ctx, object.actorId);
  if (target === undefined) return undefined;
  const [follower, sender] = await Promise.all([
    deps.actorResolverByUri.resolve(target.actorUri),
    deps.actorResolverByUri.resolve(senderUri.href),
  ]);
  if (follower.val === undefined || sender.val === undefined) return undefined;
  const follow = (await deps.followResolver.resolve({ followerId: follower.val.id, followingId: sender.val.id })).val;
  return follow === undefined ? undefined : target;
};

const deletedPostTargetOf = async (
  deps: PluginInboxTargetDeps,
  activity: Delete,
): Promise<DeletedPostTarget | undefined> => {
  const objectUri = activity.objectId?.href;
  const senderUri = activity.actorId?.href;
  if (objectUri === undefined || senderUri === undefined) return undefined;
  const post = (await deps.remotePostResolverByUri.resolve({ uri: objectUri })).val;
  if (post === undefined) return undefined;
  const author = (await deps.actorResolverById.resolve(post.actorId)).val;
  if (author === undefined || author.uri !== senderUri) return undefined;
  const recipientActorUris = (await deps.remotePostRecipientsResolver.resolve(post.postId)).val;
  return { deletedPost: { authorUri: author.uri, visibility: post.visibility, recipientActorUris } };
};

export const pluginInboxTargetOf = async (
  deps: PluginInboxTargetDeps,
  ctx: InboxContext<unknown>,
  activity: Activity,
): Promise<PluginInboxTarget | undefined> => {
  if (activity instanceof Follow) return localActorOf(ctx, activity.objectId);
  if (activity instanceof Like || activity instanceof EmojiReact || activity instanceof Announce) {
    return localPostAuthorOf(deps, ctx, activity.objectId);
  }
  if (activity instanceof Accept || activity instanceof Reject) return followedSenderTargetOf(deps, ctx, activity);
  if (activity instanceof Delete) return deletedPostTargetOf(deps, activity);
  if (activity instanceof Undo) {
    const object = await objectOf(ctx, activity, { crossOrigin: 'ignore' });
    const senderUri = activity.actorId?.href;
    if (
      senderUri === undefined || !(object instanceof Follow || object instanceof Like || object instanceof EmojiReact
        || object instanceof Announce)
      || object.actorId?.href !== senderUri
    ) return undefined;
    return object instanceof Follow
      ? localActorOf(ctx, object.objectId)
      : localPostAuthorOf(deps, ctx, object.objectId);
  }
  return undefined;
};
