import type {
  PluginActor,
  PluginEventName,
  PluginLikeCreatedEvent,
  PluginLikeDeletedEvent,
  PluginLocalFollowAcceptedEvent,
  PluginLocalFollowRequestedEvent,
  PluginLocalFollowUndoneEvent,
  PluginPostCreatedEvent,
  PluginPostDeletedEvent,
  PluginPostUpdatedEvent,
  PluginReceivedFollowAcceptedEvent,
  PluginReceivedFollowRejectedEvent,
  PluginReceivedFollowRequestedEvent,
  PluginReceivedFollowUndoneEvent,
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
  'follow.localFollowRequested': ['follow.followRequested'],
  'follow.receivedFollowRequested': ['follow.followRequested'],
  'follow.localFollowAccepted': ['follow.followAccepted'],
  'follow.receivedFollowAccepted': ['follow.followAccepted'],
  'follow.receivedFollowRejected': ['follow.followRejected'],
  'follow.localFollowUndone': ['follow.undoFollowingProcessed'],
  'follow.receivedFollowUndone': ['follow.undoFollowingProcessed'],
};

export const FOLLOW_EVENTS_DELIVERED_FROM_MS = Date.UTC(2026, 11, 4, 17, 23, 49);

export type PluginFollowEventName = Extract<PluginEventName, `follow.${string}`>;

export type FollowTarget = Readonly<{
  name: PluginFollowEventName;
  recipient: 'follower' | 'following';
  received: boolean;
}>;

const followTargetsByDomainName: ReadonlyMap<string, readonly FollowTarget[]> = new Map([
  ['follow.followRequested', [
    { name: 'follow.localFollowRequested', recipient: 'follower', received: false },
    { name: 'follow.receivedFollowRequested', recipient: 'following', received: true },
  ]],
  ['follow.followAccepted', [
    { name: 'follow.localFollowAccepted', recipient: 'following', received: false },
    { name: 'follow.receivedFollowAccepted', recipient: 'follower', received: true },
  ]],
  ['follow.followRejected', [
    { name: 'follow.receivedFollowRejected', recipient: 'follower', received: true },
  ]],
  ['follow.undoFollowingProcessed', [
    { name: 'follow.localFollowUndone', recipient: 'follower', received: false },
    { name: 'follow.receivedFollowUndone', recipient: 'following', received: true },
  ]],
]);

export const followTargetsOf = (domainName: string): readonly FollowTarget[] =>
  followTargetsByDomainName.get(domainName) ?? [];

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

const followPayloadSchema = z.object({
  followerId: ActorId.zodType,
  followingId: ActorId.zodType,
});

export type FollowPayload = z.infer<typeof followPayloadSchema>;

export const parseFollowPayload = (record: PluginEventRecord): FollowPayload | undefined => {
  if (record.eventPayload === null) return undefined;
  try {
    const parsed = followPayloadSchema.safeParse(JSON.parse(record.eventPayload));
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

export const toPluginFollowEvent = (
  name: PluginFollowEventName,
  record: PluginEventRecord,
  actor: PluginActor,
):
  | PluginLocalFollowRequestedEvent
  | PluginReceivedFollowRequestedEvent
  | PluginLocalFollowAcceptedEvent
  | PluginReceivedFollowAcceptedEvent
  | PluginReceivedFollowRejectedEvent
  | PluginLocalFollowUndoneEvent
  | PluginReceivedFollowUndoneEvent => ({
    ...baseOf(record),
    name,
    actor,
  });
