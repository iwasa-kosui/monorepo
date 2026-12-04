import type {
  PluginActor,
  PluginEventName,
  PluginLikeCreatedEvent,
  PluginLikeDeletedEvent,
  PluginPostCreatedEvent,
  PluginPostDeletedEvent,
  PluginPostUpdatedEvent,
  PluginReceivedLikeCreatedEvent,
  PluginReceivedLikeDeletedEvent,
  PluginReceivedRepostCreatedEvent,
  PluginReceivedRepostDeletedEvent,
  PluginRepostCreatedEvent,
  PluginRepostDeletedEvent,
} from '@iwasa-kosui/iori-plugin-api';
import z from 'zod/v4';

import { remoteAcctOf } from '../domain/actor/acct.ts';
import type { LocalActor, RemoteActor } from '../domain/actor/actor.ts';
import { ActorId } from '../domain/actor/actorId.ts';
import type { PostWithAuthor } from '../domain/post/post.ts';
import { PostId } from '../domain/post/postId.ts';
import { Visibility } from '../domain/post/visibility.ts';
import { toPluginPost } from './pluginContext.ts';
import type { PluginEventRecord } from './pluginEventCursor.ts';

const domainEventNamesByPluginEventName: Readonly<Record<PluginEventName, readonly string[]>> = {
  'post.created': ['post.created'],
  'post.updated': ['post.updated'],
  'post.deleted': ['post.deleted'],
  'like.localLikeCreated': ['like.localLikeCreated'],
  'like.localLikeDeleted': ['like.localLikeDeleted'],
  'like.receivedLikeCreated': ['like.remoteLikeCreated', 'like.localLikeCreated'],
  'like.receivedLikeDeleted': ['like.remoteLikeDeleted', 'like.localLikeDeleted'],
  'repost.repostCreated': ['repost.repostCreated'],
  'repost.repostDeleted': ['repost.repostDeleted'],
  'repost.receivedRepostCreated': ['repost.repostCreated'],
  'repost.receivedRepostDeleted': ['repost.repostDeleted'],
};

export const domainEventNamesOf = (names: readonly PluginEventName[]): readonly string[] => [
  ...new Set(names.flatMap((name) => domainEventNamesByPluginEventName[name])),
];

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

const postParticipantsPayloadSchema = z.object({
  participantActorUris: z.array(z.string()),
});

export const parseParticipantActorUris = (record: PluginEventRecord): readonly string[] => {
  if (record.eventPayload === null) return [];
  try {
    const parsed = postParticipantsPayloadSchema.safeParse(JSON.parse(record.eventPayload));
    return parsed.success ? parsed.data.participantActorUris : [];
  } catch {
    return [];
  }
};

const postReactionPayloadSchema = z.object({
  actorId: ActorId.zodType,
  postId: PostId.zodType,
});

export type PostReactionPayload = z.infer<typeof postReactionPayloadSchema>;

const likeCreatedPayloadSchema = postReactionPayloadSchema.extend({ type: z.string() });

const likeTypeOf: Readonly<Record<string, string>> = {
  'like.localLikeCreated': 'local',
  'like.remoteLikeCreated': 'remote',
};

export const parsePostReactionPayload = (record: PluginEventRecord): PostReactionPayload | undefined => {
  if (record.eventPayload === null) return undefined;
  try {
    const json: unknown = JSON.parse(record.eventPayload);
    const likeType = likeTypeOf[record.eventName];
    if (likeType !== undefined) {
      const parsed = likeCreatedPayloadSchema.safeParse(json);
      return parsed.success && parsed.data.type === likeType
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

export const toPluginActor = (actor: RemoteActor): PluginActor => ({
  actorId: actor.id,
  username: actor.username === undefined || actor.username.length === 0 ? null : actor.username,
  uri: actor.uri,
  acct: remoteAcctOf({ username: actor.username, url: actor.url, uri: actor.uri }),
});

export const toPluginLocalActor = (actor: LocalActor, username: string): PluginActor => ({
  actorId: actor.id,
  username,
  uri: actor.uri,
  acct: username,
});

export const toPluginReceivedReactionEvent = (
  origin: string,
  name: 'like.receivedLikeCreated' | 'repost.receivedRepostCreated',
  record: PluginEventRecord,
  post: PostWithAuthor,
  actor: PluginActor,
): PluginReceivedLikeCreatedEvent | PluginReceivedRepostCreatedEvent => ({
  ...baseOf(record),
  name,
  post: toPluginPost(origin, post),
  actor,
});

export const toPluginReceivedReactionUndoEvent = (
  name: 'like.receivedLikeDeleted' | 'repost.receivedRepostDeleted',
  record: PluginEventRecord,
  payload: PostReactionPayload,
  actor: PluginActor,
): PluginReceivedLikeDeletedEvent | PluginReceivedRepostDeletedEvent => ({
  ...baseOf(record),
  name,
  postId: payload.postId,
  actor,
});
