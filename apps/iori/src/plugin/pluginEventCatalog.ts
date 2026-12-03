import type {
  PluginLikeCreatedEvent,
  PluginLikeDeletedEvent,
  PluginPostCreatedEvent,
  PluginPostDeletedEvent,
  PluginPostUpdatedEvent,
  PluginRepostCreatedEvent,
  PluginRepostDeletedEvent,
} from '@iwasa-kosui/iori-plugin-api';
import z from 'zod/v4';

import { ActorId } from '../domain/actor/actorId.ts';
import type { PostWithAuthor } from '../domain/post/post.ts';
import { PostId } from '../domain/post/postId.ts';
import { Visibility } from '../domain/post/visibility.ts';
import { toPluginPost } from './pluginContext.ts';
import type { PluginEventRecord } from './pluginEventCursor.ts';

const postDeletedPayloadSchema = z.object({
  postId: PostId.zodType,
  actorId: ActorId.zodType,
  visibility: z.nullable(Visibility.zodType),
  type: z.enum(['local', 'remote']),
});

export type PostDeletedPayload = z.infer<typeof postDeletedPayloadSchema>;

export const parsePostDeletedPayload = (record: PluginEventRecord): PostDeletedPayload | undefined => {
  if (record.eventPayload === null) return undefined;
  try {
    const parsed = postDeletedPayloadSchema.safeParse(JSON.parse(record.eventPayload));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

const postReactionPayloadSchema = z.object({
  actorId: ActorId.zodType,
  postId: PostId.zodType,
});

export type PostReactionPayload = z.infer<typeof postReactionPayloadSchema>;

const likeCreatedPayloadSchema = postReactionPayloadSchema.extend({ type: z.string() });

export const parsePostReactionPayload = (record: PluginEventRecord): PostReactionPayload | undefined => {
  if (record.eventPayload === null) return undefined;
  try {
    const json: unknown = JSON.parse(record.eventPayload);
    if (record.eventName === 'like.localLikeCreated') {
      const parsed = likeCreatedPayloadSchema.safeParse(json);
      return parsed.success && parsed.data.type === 'local'
        ? { actorId: parsed.data.actorId, postId: parsed.data.postId }
        : undefined;
    }
    const parsed = postReactionPayloadSchema.safeParse(json);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

export const parsePostReactionUndoPayload = (record: PluginEventRecord): PostReactionPayload | undefined => {
  if (record.eventPayload === null) return undefined;
  try {
    const parsed = postReactionPayloadSchema.safeParse(JSON.parse(record.eventPayload));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

const baseOf = (record: PluginEventRecord) => ({
  id: record.eventId,
  occurredAt: new Date(record.occurredAt).toISOString(),
});

export const toPluginPostEvent = (
  origin: string,
  name: 'post.created' | 'post.updated',
  record: PluginEventRecord,
  post: PostWithAuthor,
): PluginPostCreatedEvent | PluginPostUpdatedEvent => ({
  ...baseOf(record),
  name,
  post: toPluginPost(origin, post),
});

export const toPluginPostDeletedEvent = (
  record: PluginEventRecord,
  payload: PostDeletedPayload,
): PluginPostDeletedEvent => ({
  ...baseOf(record),
  name: 'post.deleted',
  postId: payload.postId,
  actorId: payload.actorId,
  visibility: payload.visibility,
});

export const toPluginPostReactionEvent = (
  origin: string,
  name: 'like.localLikeCreated' | 'repost.repostCreated',
  record: PluginEventRecord,
  post: PostWithAuthor,
): PluginLikeCreatedEvent | PluginRepostCreatedEvent => ({
  ...baseOf(record),
  name,
  post: toPluginPost(origin, post),
});

export const toPluginPostReactionUndoEvent = (
  name: 'like.localLikeDeleted' | 'repost.repostDeleted',
  record: PluginEventRecord,
  payload: PostReactionPayload,
): PluginLikeDeletedEvent | PluginRepostDeletedEvent => ({
  ...baseOf(record),
  name,
  postId: payload.postId,
});
