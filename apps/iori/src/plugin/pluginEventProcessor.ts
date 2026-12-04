import type {
  IoriPlugin,
  PluginActor,
  PluginEvent,
  PluginEventHandler,
  PluginLogger,
} from '@iwasa-kosui/iori-plugin-api';
import { RA } from '@iwasa-kosui/result';

import { createD1ActorResolverByUri } from '../adaptor/d1/actor/actorResolverByUri.ts';
import { createD1BlockResolver } from '../adaptor/d1/block/blockResolver.ts';
import { createD1Db } from '../adaptor/d1/client.ts';
import {
  createD1PluginEventCursorStore,
  createD1PluginEventSource,
} from '../adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { createD1PostsWithAuthorResolverByPostIds } from '../adaptor/d1/post/postWithAuthorBatch.ts';
import type { Actor, ActorResolverByUri } from '../domain/actor/actor.ts';
import type { ActorId } from '../domain/actor/actorId.ts';
import type { BlockResolver } from '../domain/block/block.ts';
import { Instant } from '../domain/instant/instant.ts';
import { PluginActorSetting, PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import { PluginInstallation } from '../domain/pluginInstallation/pluginInstallation.ts';
import type { PostsWithAuthorResolverByPostIds, PostWithAuthor } from '../domain/post/post.ts';
import { PostId } from '../domain/post/postId.ts';
import { Visibility } from '../domain/post/visibility.ts';
import type { User } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import { createPluginContextFactoryOf, createPluginScheduledProcessPorts } from '../runtime/pluginRuntime.ts';
import { isBlockedBy } from '../useCase/helper/isBlockedBy.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { installedPluginRegistry } from './installedPluginRegistry.ts';
import type { PluginContextFactory } from './pluginContext.ts';
import {
  domainEventNamesOf,
  FOLLOW_EVENTS_DELIVERED_FROM_MS,
  followTargetsOf,
  parseFollowPayload,
  parseParticipantActorUris,
  parsePostDeletedPayload,
  parsePostReactionPayload,
  parsePostReactionUndoPayload,
  type PostReactionPayload,
  toPluginActor,
  toPluginFollowEvent,
  toPluginLocalActor,
  toPluginPostDeletedEvent,
  toPluginPostEvent,
  toPluginPostReactionEvent,
  toPluginPostReactionUndoEvent,
  toPluginReceivedReactionEvent,
  toPluginReceivedReactionUndoEvent,
} from './pluginEventCatalog.ts';
import {
  PLUGIN_EVENT_MAX_FAILURES,
  PluginEventCursor,
  type PluginEventCursorKey,
  type PluginEventCursorStore,
  type PluginEventPosition,
  type PluginEventRecord,
  type PluginEventSource,
  PluginFailure,
} from './pluginEventCursor.ts';
import { PluginEventMessage } from './pluginEventMessage.ts';
import {
  type PluginInvocationPorts,
  preparePluginInvocation,
  runPluginInvocation,
  summarizeError,
} from './pluginInvocation.ts';
import { createConsolePluginLogger } from './pluginLogger.ts';
import type { PluginRegistry } from './pluginRegistry.ts';

export const PLUGIN_EVENT_TIMEOUT_MS = 30 * 1000;

const PLUGIN_EVENT_MIN_REMAINING_MS = 5 * 1000;

export type PluginEventQueueMessage = Readonly<{ body: unknown; ack: () => void }>;

export type PluginEventProcessPorts = Readonly<{
  cursorStore: PluginEventCursorStore;
  source: PluginEventSource;
  postsResolver: PostsWithAuthorResolverByPostIds;
  blockResolver: BlockResolver;
  actorResolverByUri: ActorResolverByUri;
}>;

export type PluginEventDeps = Readonly<{
  registry: PluginRegistry;
  createPorts: (env: IoriWorkerEnv) => PluginInvocationPorts;
  createEventPorts: (env: IoriWorkerEnv) => PluginEventProcessPorts;
  createContext: (env: IoriWorkerEnv) => PluginContextFactory;
  createLogger: (pluginId: string) => PluginLogger;
  now: () => number;
  generateId: () => string;
  timeoutMs: number;
}>;

const defaultDeps: PluginEventDeps = {
  registry: installedPluginRegistry,
  createPorts: (env) => createPluginScheduledProcessPorts(createD1Db(env.DB), env),
  createEventPorts: (env) => {
    const db = createD1Db(env.DB);
    return {
      cursorStore: createD1PluginEventCursorStore(db),
      source: createD1PluginEventSource(db),
      postsResolver: createD1PostsWithAuthorResolverByPostIds(db),
      blockResolver: createD1BlockResolver(db),
      actorResolverByUri: createD1ActorResolverByUri(db),
    };
  },
  createContext: createPluginContextFactoryOf,
  createLogger: createConsolePluginLogger,
  now: Date.now,
  generateId: () => crypto.randomUUID(),
  timeoutMs: PLUGIN_EVENT_TIMEOUT_MS,
};

type Recipient = Readonly<{ actorId: ActorId | undefined }>;

type Delivery = Readonly<{ recipient: Recipient; event: PluginEvent }>;

const isPostReactionName = (name: string): name is 'like.localLikeCreated' | 'repost.repostCreated' =>
  name === 'like.localLikeCreated' || name === 'repost.repostCreated';

const isPostReactionUndoName = (name: string): name is 'like.localLikeDeleted' | 'repost.repostDeleted' =>
  name === 'like.localLikeDeleted' || name === 'repost.repostDeleted';

type ReceivedReaction =
  | Readonly<{ name: 'like.receivedLikeCreated' | 'repost.receivedRepostCreated'; payload: PostReactionPayload }>
  | Readonly<{ name: 'like.receivedLikeDeleted' | 'repost.receivedRepostDeleted'; payload: PostReactionPayload }>;

type DeliveryOutcome = 'delivered' | 'failed' | 'interrupted';

type DeliverResult = 'superseded' | 'ended';

const receivedCreatedNameOf = (
  domainName: string,
): 'like.receivedLikeCreated' | 'repost.receivedRepostCreated' | undefined =>
  domainName === 'like.remoteLikeCreated' || domainName === 'like.localLikeCreated'
    ? 'like.receivedLikeCreated'
    : domainName === 'repost.repostCreated'
    ? 'repost.receivedRepostCreated'
    : undefined;

const receivedDeletedNameOf = (
  domainName: string,
): 'like.receivedLikeDeleted' | 'repost.receivedRepostDeleted' | undefined =>
  domainName === 'like.remoteLikeDeleted' || domainName === 'like.localLikeDeleted'
    ? 'like.receivedLikeDeleted'
    : domainName === 'repost.repostDeleted'
    ? 'repost.receivedRepostDeleted'
    : undefined;

const postIdOf = (record: PluginEventRecord): PostId | undefined => {
  const parsed = PostId.parse(record.aggregateId);
  return parsed.ok ? parsed.val : undefined;
};

const deliver = async (
  env: IoriWorkerEnv,
  message: PluginEventMessage,
  plugin: IoriPlugin,
  handler: PluginEventHandler,
  deps: PluginEventDeps,
  eventPorts: PluginEventProcessPorts,
  confirmedAtStart: PluginEventPosition,
): Promise<DeliverResult> => {
  const key: PluginEventCursorKey = { pluginId: message.pluginId, handlerName: message.handlerName };
  const { generation } = message;
  const pluginId = PluginId.orThrow(plugin.id);
  const deadline = deps.now() + deps.timeoutMs;
  const ports = deps.createPorts(env);

  const records = (await eventPorts.source.readByIds(message.eventIds))
    .filter((record) => PluginEventCursor.isBefore(confirmedAtStart, record));
  const postIds = records.flatMap((record) =>
    record.eventName === 'post.created' || record.eventName === 'post.updated' ? postIdOf(record) ?? [] : []
  );
  const subscribedDomainNames = domainEventNamesOf(handler.events);
  const subscribes = (name: string): boolean => handler.events.some((subscribed) => subscribed === name);
  const undos = new Map<PluginEventRecord, PostReactionPayload>();
  const receivedReactions = new Map<PluginEventRecord, ReceivedReaction>();
  if (plugin.scope === 'actor') {
    for (const record of records) {
      const createdName = receivedCreatedNameOf(record.eventName);
      if (createdName !== undefined && subscribes(createdName)) {
        const payload = parsePostReactionPayload(record);
        if (payload !== undefined) receivedReactions.set(record, { name: createdName, payload });
      }
      const deletedName = receivedDeletedNameOf(record.eventName);
      if (deletedName !== undefined && subscribes(deletedName)) {
        const payload = parsePostReactionUndoPayload(record);
        if (payload !== undefined) receivedReactions.set(record, { name: deletedName, payload });
      }
    }
    for (const record of records) {
      if (!isPostReactionUndoName(record.eventName) || !handler.events.some((name) => name === record.eventName)) {
        continue;
      }
      const payload = parsePostReactionUndoPayload(record);
      if (payload !== undefined) undos.set(record, payload);
    }
  }
  const posts = (await eventPorts.postsResolver.resolve({
    postIds: [
      ...postIds,
      ...[...undos.values()].map((payload) => payload.postId),
      ...[...receivedReactions.values()].map(({ payload }) => payload.postId),
    ],
    currentActorId: undefined,
  })).val;

  const reactions = new Map<PluginEventRecord, PostReactionPayload>();
  const reactionPostIdsByActor = new Map<ActorId, PostId[]>();
  if (plugin.scope === 'actor') {
    for (const record of records) {
      if (!isPostReactionName(record.eventName) || !handler.events.some((name) => name === record.eventName)) continue;
      const payload = parsePostReactionPayload(record);
      if (payload === undefined) continue;
      reactions.set(record, payload);
      reactionPostIdsByActor.set(payload.actorId, [
        ...reactionPostIdsByActor.get(payload.actorId) ?? [],
        payload.postId,
      ]);
    }
  }
  const actorByActorId = new Map<ActorId, Actor | undefined>();
  const visiblePostsByActor = new Map<ActorId, Promise<ReadonlyMap<PostId, PostWithAuthor>>>();
  const actorOf = async (actorId: ActorId): Promise<Actor | undefined> => {
    if (!actorByActorId.has(actorId)) {
      actorByActorId.set(actorId, (await ports.actorResolverById.resolve(actorId)).val);
    }
    return actorByActorId.get(actorId);
  };
  const actorByUri = new Map<string, Actor | undefined>();
  const actorOfUri = async (uri: string): Promise<Actor | undefined> => {
    if (!actorByUri.has(uri)) {
      actorByUri.set(uri, (await eventPorts.actorResolverByUri.resolve(uri)).val);
    }
    return actorByUri.get(uri);
  };
  const isLocalActor = async (actorId: ActorId): Promise<boolean> => (await actorOf(actorId))?.type === 'local';
  const visiblePostsOf = (actorId: ActorId): Promise<ReadonlyMap<PostId, PostWithAuthor>> => {
    let visible = visiblePostsByActor.get(actorId);
    if (visible === undefined) {
      visible = eventPorts.postsResolver.resolve({
        postIds: reactionPostIdsByActor.get(actorId) ?? [],
        currentActorId: actorId,
        onlyVisibleToViewer: true,
      }).then((resolved) => resolved.val);
      visiblePostsByActor.set(actorId, visible);
    }
    return visible;
  };

  const enabledByActor = new Map<ActorId, boolean>();
  const recipientOf = async (
    { actorId, visibility }: Readonly<{ actorId: ActorId; visibility: Visibility | null }>,
  ): Promise<Recipient | undefined> => {
    if (plugin.scope === 'instance') {
      return Visibility.isVisibleToAnonymous(visibility) ? { actorId: undefined } : undefined;
    }
    let enabled = enabledByActor.get(actorId);
    if (enabled === undefined) {
      enabled = PluginActorSetting.isEnabled((await ports.actorSettingResolver.resolve({ pluginId, actorId })).val);
      enabledByActor.set(actorId, enabled);
    }
    return enabled ? { actorId } : undefined;
  };

  const blockedByUser = new Map<string, boolean>();
  const isBlockedByUserOf = async (userId: UserId, actorId: ActorId): Promise<boolean> => {
    const blockKey = `${userId}:${actorId}`;
    let blocked = blockedByUser.get(blockKey);
    if (blocked === undefined) {
      blocked = await isBlockedBy(eventPorts.blockResolver, userId, actorId);
      blockedByUser.set(blockKey, blocked);
    }
    return blocked;
  };

  const userByUserId = new Map<UserId, User | undefined>();
  const userOf = async (userId: UserId): Promise<User | undefined> => {
    if (!userByUserId.has(userId)) {
      userByUserId.set(userId, (await ports.userResolver.resolve(userId)).val);
    }
    return userByUserId.get(userId);
  };
  const pluginActorOf = async (actor: Actor): Promise<PluginActor | undefined> => {
    if (actor.type === 'remote') return toPluginActor(actor);
    const user = await userOf(actor.userId);
    return user === undefined ? undefined : toPluginLocalActor(actor, user.username);
  };

  const receivedDeliveryOf = async (record: PluginEventRecord): Promise<Delivery | undefined> => {
    const reaction = receivedReactions.get(record);
    if (reaction === undefined) return undefined;
    const actor = await actorOf(reaction.payload.actorId);
    const post = posts.get(reaction.payload.postId);
    if (actor === undefined || post === undefined || post.type !== 'local' || post.actorId === actor.id) {
      return undefined;
    }
    const recipient = await recipientOf({ actorId: post.actorId, visibility: null });
    if (recipient === undefined || await isBlockedByUserOf(post.userId, actor.id)) return undefined;
    const pluginActor = await pluginActorOf(actor);
    if (pluginActor === undefined) {
      console.warn('iori plugin events: the reacting actor\'s user was not found, delivery to the author skipped.', {
        pluginId: plugin.id,
        handlerName: handler.name,
        eventId: record.eventId,
        actorId: actor.id,
      });
      return undefined;
    }
    return {
      recipient,
      event: reaction.name === 'like.receivedLikeCreated' || reaction.name === 'repost.receivedRepostCreated'
        ? toPluginReceivedReactionEvent(env.ORIGIN, reaction.name, record, post, pluginActor)
        : toPluginReceivedReactionUndoEvent(reaction.name, record, reaction.payload, pluginActor),
    };
  };

  const ownDeliveryOf = async (record: PluginEventRecord): Promise<Delivery | undefined> => {
    if (record.eventName === 'post.deleted') {
      const payload = parsePostDeletedPayload(record);
      if (payload === undefined || payload.type !== 'local') return undefined;
      const recipient = await recipientOf(payload);
      return recipient === undefined ? undefined : { recipient, event: toPluginPostDeletedEvent(record, payload) };
    }
    if (isPostReactionName(record.eventName)) {
      const payload = reactions.get(record);
      if (payload === undefined || !await isLocalActor(payload.actorId)) return undefined;
      const recipient = await recipientOf({ actorId: payload.actorId, visibility: null });
      if (recipient === undefined) return undefined;
      const post = (await visiblePostsOf(payload.actorId)).get(payload.postId);
      return post === undefined
        ? undefined
        : { recipient, event: toPluginPostReactionEvent(env.ORIGIN, record.eventName, record, post) };
    }
    if (isPostReactionUndoName(record.eventName)) {
      const payload = undos.get(record);
      if (payload === undefined || !await isLocalActor(payload.actorId)) return undefined;
      const recipient = await recipientOf({ actorId: payload.actorId, visibility: null });
      return recipient === undefined || !posts.has(payload.postId)
        ? undefined
        : { recipient, event: toPluginPostReactionUndoEvent(record.eventName, record, payload) };
    }
    if (record.eventName !== 'post.created' && record.eventName !== 'post.updated') return undefined;
    const postId = postIdOf(record);
    const post = postId === undefined ? undefined : posts.get(postId);
    if (post === undefined) return undefined;
    const recipient = await recipientOf(post);
    return recipient === undefined
      ? undefined
      : { recipient, event: toPluginPostEvent(env.ORIGIN, record.eventName, record, post) };
  };

  const participantDeliveriesOf = async (record: PluginEventRecord): Promise<readonly Delivery[]> => {
    if (plugin.scope !== 'actor' || (record.eventName !== 'post.created' && record.eventName !== 'post.updated')) {
      return [];
    }
    const postId = postIdOf(record);
    const post = postId === undefined ? undefined : posts.get(postId);
    if (post === undefined || post.type !== 'local' || post.visibility !== 'direct') return [];
    const eventName = record.eventName;
    const deliveries = new Map<ActorId, Delivery>();
    for (const uri of parseParticipantActorUris(record)) {
      const participant = await actorOfUri(uri);
      if (
        participant === undefined || participant.type !== 'local' || participant.id === post.actorId
        || deliveries.has(participant.id)
      ) {
        continue;
      }
      const recipient = await recipientOf({ actorId: participant.id, visibility: null });
      if (recipient === undefined || await isBlockedByUserOf(participant.userId, post.actorId)) continue;
      deliveries.set(participant.id, { recipient, event: toPluginPostEvent(env.ORIGIN, eventName, record, post) });
    }
    return [...deliveries.values()];
  };

  const followDeliveriesOf = async (record: PluginEventRecord): Promise<readonly Delivery[]> => {
    const payload = parseFollowPayload(record);
    if (plugin.scope !== 'actor' || record.occurredAt < FOLLOW_EVENTS_DELIVERED_FROM_MS || payload === undefined) {
      return [];
    }
    const deliveries: Delivery[] = [];
    for (const target of followTargetsOf(record.eventName)) {
      if (!subscribes(target.name) || (target.received && payload.followerId === payload.followingId)) continue;
      const [recipientId, otherId] = target.recipient === 'follower'
        ? [payload.followerId, payload.followingId]
        : [payload.followingId, payload.followerId];
      const recipientActor = await actorOf(recipientId);
      if (recipientActor?.type !== 'local') continue;
      const recipient = await recipientOf({ actorId: recipientActor.id, visibility: null });
      const other = await actorOf(otherId);
      if (recipient === undefined || other === undefined) continue;
      if (target.received && await isBlockedByUserOf(recipientActor.userId, other.id)) continue;
      const pluginActor = await pluginActorOf(other);
      if (pluginActor === undefined) {
        console.warn('iori plugin events: the other actor\'s user was not found, follow delivery skipped.', {
          pluginId: plugin.id,
          handlerName: handler.name,
          eventId: record.eventId,
          actorId: other.id,
        });
        continue;
      }
      deliveries.push({ recipient, event: toPluginFollowEvent(target.name, record, pluginActor) });
    }
    return deliveries;
  };

  const deliveryOf = async (record: PluginEventRecord): Promise<readonly Delivery[]> => {
    if (!subscribedDomainNames.includes(record.eventName)) return [];
    if (followTargetsOf(record.eventName).length > 0) return followDeliveriesOf(record);
    const own = await ownDeliveryOf(record);
    const participants = await participantDeliveriesOf(record);
    const received = await receivedDeliveryOf(record);
    return [...own === undefined ? [] : [own], ...participants, ...received === undefined ? [] : [received]];
  };

  const send = async (record: PluginEventRecord, { recipient, event }: Delivery): Promise<DeliveryOutcome> => {
    const remaining = deadline - deps.now();
    if (remaining < PLUGIN_EVENT_MIN_REMAINING_MS) return 'interrupted';
    const prepared = await preparePluginInvocation(ports, deps, {
      plugin,
      actorId: recipient.actorId,
      settingsWarning: 'iori plugin events: settings do not satisfy the schema, handler skipped.',
      warningFields: { pluginId: plugin.id, handlerName: handler.name, actorId: recipient.actorId },
    });
    if (prepared === undefined) {
      const installation = (await ports.installationResolver.resolve(pluginId)).val;
      const health = (await ports.healthResolver.resolve(pluginId)).val;
      if (
        !PluginInstallation.isEnabled(installation)
        || PluginInstallation.isSuspended(health, Instant.orThrow(deps.now()))
      ) {
        return 'interrupted';
      }
      console.error('iori plugin events: the invocation could not be prepared, event skipped.', {
        pluginId: plugin.id,
        handlerName: handler.name,
        eventId: record.eventId,
        actorId: recipient.actorId,
      });
      return 'delivered';
    }

    const ctx = deps.createContext(env)({
      plugin,
      actor: prepared.actor,
      settings: prepared.settings,
      secrets: prepared.secrets,
      log: prepared.log,
    });
    const succeeded = await runPluginInvocation(
      ports,
      prepared,
      () => handler.handle(event, ctx),
      { now: deps.now, timeoutMs: remaining },
      {
        message: 'iori plugin event handler failed.',
        fields: { pluginId: plugin.id, handlerName: handler.name, eventId: record.eventId, actorId: recipient.actorId },
      },
    );
    return succeeded ? 'delivered' : 'failed';
  };

  const sendAll = async (record: PluginEventRecord, deliveries: readonly Delivery[]): Promise<DeliveryOutcome> => {
    for (const delivery of deliveries) {
      const outcome = await send(record, delivery);
      if (outcome !== 'delivered') return outcome;
    }
    return 'delivered';
  };

  const attemptOf = RA.try(
    async (record: PluginEventRecord): Promise<DeliveryOutcome> => sendAll(record, await deliveryOf(record)),
    summarizeError,
  );

  let confirmed = confirmedAtStart;
  for (const record of records) {
    const position = { occurredAt: record.occurredAt, eventId: record.eventId };
    const advance = () => eventPorts.cursorStore.advance({ key, generation, confirmed: position, at: deps.now() });
    const attempted = await attemptOf(record);
    if (!attempted.ok) {
      console.error('iori plugin events: processing the event threw.', {
        pluginId: plugin.id,
        handlerName: handler.name,
        eventId: record.eventId,
        error: attempted.err,
      });
    }
    const outcome: DeliveryOutcome = attempted.ok ? attempted.val : 'failed';
    if (outcome === 'interrupted') return 'ended';
    if (outcome === 'delivered') {
      if (!await advance()) return 'superseded';
      confirmed = position;
      continue;
    }
    const failures = await eventPorts.cursorStore.recordFailure({ key, generation, at: deps.now() });
    if (failures !== undefined && failures >= PLUGIN_EVENT_MAX_FAILURES) {
      const failure = PluginFailure.skippedAfterConsecutiveFailures({
        key,
        generation,
        skippedFrom: confirmed,
        skippedTo: position,
        id: deps.generateId(),
        at: deps.now(),
      });
      if (!failure.ok) return 'ended';
      console.error('iori plugin events: gave up on the event after consecutive failures, skipped.', {
        pluginId: plugin.id,
        handlerName: handler.name,
        eventId: record.eventId,
        failures,
        cause: attempted.ok ? 'handler failed' : 'threw',
        error: attempted.ok ? undefined : attempted.err,
      });
      await eventPorts.cursorStore.skipAfterConsecutiveFailures(failure.val);
    }
    return 'ended';
  }
  return 'ended';
};

const processMessage = async (env: IoriWorkerEnv, body: unknown, deps: PluginEventDeps): Promise<void> => {
  const parsed = PluginEventMessage.parse(body);
  if (!parsed.ok) {
    console.error('iori plugin events: malformed message dropped.', { error: parsed.err.message });
    return;
  }
  const message = parsed.val;
  const plugin = deps.registry.plugins.get(message.pluginId);
  const handler = plugin?.extensions.events?.find((candidate) => candidate.name === message.handlerName);
  if (plugin === undefined || handler === undefined) {
    console.warn('iori plugin events: message for an unregistered handler dropped.', {
      pluginId: message.pluginId,
      handlerName: message.handlerName,
    });
    return;
  }
  const key: PluginEventCursorKey = { pluginId: message.pluginId, handlerName: message.handlerName };
  const eventPorts = deps.createEventPorts(env);
  const cursor = await eventPorts.cursorStore.resolve(key);
  if (cursor === undefined || cursor.generation !== message.generation) {
    console.info('iori plugin events: stale message dropped.', { ...key, generation: message.generation });
    return;
  }
  let result: DeliverResult = 'ended';
  try {
    result = await deliver(env, message, plugin, handler, deps, eventPorts, cursor.confirmed);
  } finally {
    if (result !== 'superseded') {
      await eventPorts.cursorStore.finish({ key, generation: message.generation, at: deps.now() });
    }
  }
};

export const processPluginEventMessages = async (
  env: IoriWorkerEnv,
  messages: readonly PluginEventQueueMessage[],
  deps: PluginEventDeps = defaultDeps,
): Promise<void> => {
  for (const message of messages) {
    try {
      await processMessage(env, message.body, deps);
    } catch (error) {
      console.error('iori plugin events: failed.', { error: summarizeError(error) });
    } finally {
      message.ack();
    }
  }
};
