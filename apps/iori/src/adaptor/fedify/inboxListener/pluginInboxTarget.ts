import type { InboxContext } from '@fedify/fedify';
import { Accept, type Activity, Announce, Block, EmojiReact, Follow, Like, Reject, Undo } from '@fedify/vocab';

import type { ActorId } from '../../../domain/actor/actorId.ts';
import type { PostResolver } from '../../../domain/post/post.ts';
import { PostId } from '../../../domain/post/postId.ts';
import { summarizeError } from '../../../plugin/pluginInvocation.ts';
import { INSTANCE_ACTOR_IDENTIFIER } from '../sharedKeyDispatcher.ts';

export type PluginInboxTarget = Readonly<{ actorUri: string }> | Readonly<{ actorId: ActorId }>;

export type PluginInboxTargetDeps = Readonly<{ postResolver: PostResolver }>;

const localActorOf = (ctx: InboxContext<unknown>, uri: URL | null): PluginInboxTarget | undefined => {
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
  return post?.type === 'local' ? { actorId: post.actorId } : undefined;
};

const objectOf = async (
  ctx: InboxContext<unknown>,
  activity: Accept | Reject | Undo,
  crossOrigin: 'ignore' | 'trust',
) => {
  try {
    const documentLoader = await ctx.getDocumentLoader({ identifier: ctx.recipient ?? INSTANCE_ACTOR_IDENTIFIER });
    return await activity.getObject({ documentLoader, crossOrigin });
  } catch (error) {
    console.warn('iori plugin inbox: failed to resolve the object of the activity, the target skipped.', {
      activityId: activity.id?.href,
      error: summarizeError(error),
    });
    return null;
  }
};

export const pluginInboxTargetOf = async (
  deps: PluginInboxTargetDeps,
  ctx: InboxContext<unknown>,
  activity: Activity,
): Promise<PluginInboxTarget | undefined> => {
  if (activity instanceof Follow || activity instanceof Block) return localActorOf(ctx, activity.objectId);
  if (activity instanceof Like || activity instanceof EmojiReact || activity instanceof Announce) {
    return localPostAuthorOf(deps, ctx, activity.objectId);
  }
  if (activity instanceof Accept || activity instanceof Reject) {
    const object = await objectOf(ctx, activity, 'trust');
    return object instanceof Follow ? localActorOf(ctx, object.actorId) : undefined;
  }
  if (activity instanceof Undo) {
    const object = await objectOf(ctx, activity, 'ignore');
    if (object instanceof Follow || object instanceof Block) return localActorOf(ctx, object.objectId);
    if (object instanceof Like || object instanceof EmojiReact || object instanceof Announce) {
      return localPostAuthorOf(deps, ctx, object.objectId);
    }
  }
  return undefined;
};
