import type { InboxContext } from '@fedify/fedify';
import type { Activity } from '@fedify/vocab';
import type { PluginInboxActivityType } from '@iwasa-kosui/iori-plugin-api';

import type { ActorResolverByUri } from '../../../domain/actor/actor.ts';
import type { ActorId } from '../../../domain/actor/actorId.ts';
import type { BlockResolver } from '../../../domain/block/block.ts';
import type { FollowResolver, LocalFollowerActorIdsResolverByActorUri } from '../../../domain/follow/follow.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import {
  type PluginEnabledLocalActor,
  type PluginEnabledLocalActorsResolver,
  PluginId,
} from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationStatesResolver,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import type {
  PostResolver,
  PostResolverByUri,
  RemotePostRecipientsResolverByPostId,
} from '../../../domain/post/post.ts';
import { Visibility } from '../../../domain/post/visibility.ts';
import { PluginInboxMessage } from '../../../plugin/pluginInboxMessage.ts';
import { PluginTimeoutError, runWithTimeout, summarizeError } from '../../../plugin/pluginInvocation.ts';
import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { isBlockedBy } from '../../../useCase/helper/isBlockedBy.ts';
import type { ActorResolverById } from '../../d1/actor/actorResolverById.ts';
import { type AddressedRecipients, extractRecipientActorUris } from '../extractRecipients.ts';
import { INSTANCE_ACTOR_IDENTIFIER } from '../sharedKeyDispatcher.ts';
import { type PluginInboxTarget, pluginInboxTargetOf } from './pluginInboxTarget.ts';

type InboxActivity = Activity;

export const PLUGIN_INBOX_ACTIVITY_MAX_BYTES = 100_000;

export const PLUGIN_INBOX_DELIVERY_TIMEOUT_MS = 10 * 1000;

const QUEUE_BATCH_MAX_MESSAGES = 100;
const QUEUE_BATCH_MAX_BYTES = 200_000;

export type PluginInboxDeliveryDeps = Readonly<{
  registry: PluginRegistry;
  origin: string;
  statesResolver: PluginInstallationStatesResolver;
  enabledLocalActorsResolver: PluginEnabledLocalActorsResolver;
  actorResolverByUri: ActorResolverByUri;
  localFollowerActorIdsResolver: LocalFollowerActorIdsResolverByActorUri;
  followResolver: FollowResolver;
  blockResolver: BlockResolver;
  postResolver: PostResolver;
  remotePostResolverByUri: PostResolverByUri;
  actorResolverById: ActorResolverById;
  remotePostRecipientsResolver: RemotePostRecipientsResolverByPostId;
  queue: Readonly<{
    sendBatch: (messages: Iterable<{ body: PluginInboxMessage; contentType: 'json' }>) => Promise<unknown>;
  }>;
  now: () => number;
  timeoutMs: number;
}>;

type Json = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const idsOf = (value: unknown): readonly string[] => {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(idsOf);
  if (isRecord(value)) {
    const id = value['id'] ?? value['@id'];
    return typeof id === 'string' ? [id] : [];
  }
  return [];
};

const addressedObjectsOf = (json: Json): readonly Json[] => {
  const object = json['object'];
  const embedded = (Array.isArray(object) ? object : [object]).filter(isRecord);
  return [json, ...embedded];
};

const embeddedObjectOf = (json: Json): Json | undefined => {
  const object = json['object'];
  return (Array.isArray(object) ? object : [object]).find(isRecord);
};

const hasAddress = (addressed: Json): boolean => idsOf(addressed['to']).length + idsOf(addressed['cc']).length > 0;

const bearsPost = (activityType: PluginInboxActivityType): boolean =>
  activityType === 'Create' || activityType === 'Update';

const actsOnPost = (activityType: PluginInboxActivityType): boolean =>
  activityType === 'Like' || activityType === 'EmojiReact' || activityType === 'Announce' || activityType === 'Undo';

const visibilityOf = (
  json: Json,
  followersUri: string | undefined,
  activityType: PluginInboxActivityType,
): Visibility | null => {
  const object = bearsPost(activityType) ? embeddedObjectOf(json) : undefined;
  const addressed = object !== undefined && hasAddress(object) ? object : json;
  const to = idsOf(addressed['to']);
  const cc = idsOf(addressed['cc']);
  return to.length + cc.length === 0 ? null : Visibility.fromAddressing({ to, cc, followersUri });
};

const urlsOf = (value: unknown): readonly URL[] =>
  idsOf(value).filter((id) => URL.canParse(id)).map((id) => new URL(id));

const addressedOf = (addressed: Json): AddressedRecipients => ({
  toIds: urlsOf(addressed['to']),
  ccIds: urlsOf(addressed['cc']),
  btoIds: urlsOf(addressed['bto']),
  bccIds: urlsOf(addressed['bcc']),
  audienceIds: urlsOf(addressed['audience']),
});

const byteLengthOf = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).byteLength;

const followersIdOf = async (ctx: InboxContext<unknown>, activity: InboxActivity): Promise<URL | undefined> => {
  try {
    const documentLoader = await ctx.getDocumentLoader({ identifier: ctx.recipient ?? INSTANCE_ACTOR_IDENTIFIER });
    const actor = await activity.getActor({ documentLoader });
    return actor?.followersId ?? undefined;
  } catch (error) {
    console.warn('iori plugin inbox: failed to resolve the followers of the author, followers skipped.', {
      activityId: activity.id?.href,
      error: summarizeError(error),
    });
    return undefined;
  }
};

const keepsTargetPostVisible = async (
  activityType: PluginInboxActivityType,
  targetOf: () => Promise<PluginInboxTarget | undefined>,
): Promise<boolean> => {
  if (!actsOnPost(activityType)) return true;
  const target = await targetOf();
  return target === undefined || !('postVisibility' in target)
    || Visibility.isVisibleToAnonymous(target.postVisibility);
};

const visibleToInstancePlugins = async (
  json: Json,
  activityType: PluginInboxActivityType,
  targetOf: () => Promise<PluginInboxTarget | undefined>,
): Promise<boolean> => {
  if (activityType === 'Delete') {
    const target = await targetOf();
    return target !== undefined && 'deletedPost' in target
      && Visibility.isVisibleToAnonymous(target.deletedPost.visibility);
  }
  return Visibility.isVisibleToAnonymous(visibilityOf(json, undefined, activityType))
    && await keepsTargetPostVisible(activityType, targetOf);
};

const reachesFollowers = async (
  ctx: InboxContext<unknown>,
  activity: InboxActivity,
  json: Json,
  activityType: PluginInboxActivityType,
): Promise<boolean> => {
  const visibility = visibilityOf(json, undefined, activityType);
  if (visibility === 'public' || visibility === 'unlisted') return true;
  if (visibility !== 'direct') return false;
  const followersId = await followersIdOf(ctx, activity);
  return followersId !== undefined && visibilityOf(json, followersId.href, activityType) === 'private';
};

const targetActors = async (
  targetOf: () => Promise<PluginInboxTarget | undefined>,
  enabled: ReadonlyMap<ActorId, PluginEnabledLocalActor>,
): Promise<readonly PluginEnabledLocalActor[]> => {
  const target = await targetOf();
  if (target === undefined || 'deletedPost' in target) return [];
  return [...enabled.values()].filter((actor) =>
    'actorUri' in target ? actor.uri === target.actorUri : actor.actorId === target.actorId
  );
};

const localFollowerIdsOf = async (
  deps: PluginInboxDeliveryDeps,
  authorUri: string,
): Promise<readonly ActorId[]> => (await deps.localFollowerActorIdsResolver.resolve({ actorUri: authorUri })).val;

const actorsAmong = (
  enabled: ReadonlyMap<ActorId, PluginEnabledLocalActor>,
  recipientUris: ReadonlySet<string>,
  followerIds: readonly ActorId[],
): readonly PluginEnabledLocalActor[] => {
  const candidateIds = new Set<ActorId>(
    [...enabled.values()].filter((actor) => recipientUris.has(actor.uri)).map((actor) => actor.actorId),
  );
  for (const actorId of followerIds) candidateIds.add(actorId);
  return [...candidateIds].flatMap((actorId) => enabled.get(actorId) ?? []);
};

const deletedPostActors = async (
  deps: PluginInboxDeliveryDeps,
  targetOf: () => Promise<PluginInboxTarget | undefined>,
  enabled: ReadonlyMap<ActorId, PluginEnabledLocalActor>,
): Promise<readonly PluginEnabledLocalActor[]> => {
  const target = await targetOf();
  if (target === undefined || !('deletedPost' in target)) return [];
  const { authorUri, visibility, recipientActorUris } = target.deletedPost;
  const followerIds = visibility === null || visibility === 'direct' ? [] : await localFollowerIdsOf(deps, authorUri);
  return actorsAmong(enabled, new Set(recipientActorUris), followerIds);
};

const candidateActors = async (
  deps: PluginInboxDeliveryDeps,
  ctx: InboxContext<unknown>,
  activityType: PluginInboxActivityType,
  activity: InboxActivity,
  json: Json,
  enabled: ReadonlyMap<ActorId, PluginEnabledLocalActor>,
  targetOf: () => Promise<PluginInboxTarget | undefined>,
): Promise<readonly PluginEnabledLocalActor[]> => {
  if (activityType === 'Delete') return deletedPostActors(deps, targetOf, enabled);
  if (!bearsPost(activityType)) return targetActors(targetOf, enabled);
  const recipientUris = new Set(extractRecipientActorUris(addressedObjectsOf(json).map(addressedOf), deps.origin));
  const authorUri = activity.actorId?.href;
  const followerIds = authorUri !== undefined && await reachesFollowers(ctx, activity, json, activityType)
    ? await localFollowerIdsOf(deps, authorUri)
    : [];
  return actorsAmong(enabled, recipientUris, followerIds);
};

const withoutActorsBlockingAuthor = async (
  deps: PluginInboxDeliveryDeps,
  actors: readonly PluginEnabledLocalActor[],
  authorUri: string | undefined,
): Promise<ReadonlySet<ActorId>> => {
  if (actors.length === 0) return new Set();
  const author = authorUri === undefined ? undefined : (await deps.actorResolverByUri.resolve(authorUri)).val;
  const kept = await Promise.all(
    actors.map(async ({ actorId, userId }) =>
      author !== undefined && await isBlockedBy(deps.blockResolver, userId, author.id) ? undefined : actorId
    ),
  );
  return new Set(kept.filter((id): id is ActorId => id !== undefined));
};

const splitIntoBatches = (
  messages: readonly PluginInboxMessage[],
  activityBytes: number,
): readonly (readonly PluginInboxMessage[])[] => {
  const batches: PluginInboxMessage[][] = [];
  let current: PluginInboxMessage[] = [];
  let currentBytes = 0;
  for (const message of messages) {
    const bytes = activityBytes + byteLengthOf({ ...message, activity: {} });
    if (
      current.length > 0 && (current.length >= QUEUE_BATCH_MAX_MESSAGES || currentBytes + bytes > QUEUE_BATCH_MAX_BYTES)
    ) {
      batches.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(message);
    currentBytes += bytes;
  }
  if (current.length > 0) batches.push(current);
  return batches;
};

const resolveTargetBeforeListener = async (
  deps: PluginInboxDeliveryDeps,
  ctx: InboxContext<unknown>,
  activityType: PluginInboxActivityType,
  activity: InboxActivity,
): Promise<PluginInboxTarget | undefined> => {
  if (bearsPost(activityType) || PluginRegistry.inboxHandlersOf(deps.registry, activityType).length === 0) {
    return undefined;
  }
  try {
    let target: PluginInboxTarget | undefined;
    await runWithTimeout(async () => {
      target = await pluginInboxTargetOf(deps, ctx, activity);
    }, deps.timeoutMs);
    return target;
  } catch (error) {
    console.warn('iori plugin inbox: failed to resolve the target before the listener, the target skipped.', {
      activityId: activity.id?.href,
      error: summarizeError(error),
    });
    return undefined;
  }
};

const deliver = async (
  deps: PluginInboxDeliveryDeps,
  ctx: InboxContext<unknown>,
  activityType: PluginInboxActivityType,
  activity: InboxActivity,
  resolvedTarget: PluginInboxTarget | undefined,
): Promise<void> => {
  const handlers = PluginRegistry.inboxHandlersOf(deps.registry, activityType);
  if (handlers.length === 0) return;
  const json = await activity.toJsonLd();
  if (!isRecord(json)) {
    console.warn('iori plugin inbox: the activity is not a JSON object, not delivered.', {
      activityId: activity.id?.href,
    });
    return;
  }
  const bytes = byteLengthOf(json);
  if (bytes > PLUGIN_INBOX_ACTIVITY_MAX_BYTES) {
    console.warn('iori plugin inbox: the activity is too large, not delivered.', {
      activityId: activity.id?.href,
      bytes,
      maxBytes: PLUGIN_INBOX_ACTIVITY_MAX_BYTES,
    });
    return;
  }

  const states = (await deps.statesResolver.resolve()).val;
  const installationById = new Map(states.map(({ installation }) => [installation.pluginId, installation]));
  const healthById = new Map(states.map(({ health }) => [health.pluginId, health]));
  const at = Instant.orThrow(deps.now());
  const active = handlers.filter(({ plugin }) => {
    const pluginId = PluginId.orThrow(plugin.id);
    return PluginInstallation.isEnabled(installationById.get(pluginId))
      && !PluginInstallation.isSuspended(healthById.get(pluginId), at);
  });

  const receivedAt = deps.now();
  const create = (pluginId: string, handlerName: string, actorId?: ActorId) =>
    PluginInboxMessage.create({
      pluginId,
      handlerName,
      ...(actorId === undefined ? {} : { actorId }),
      activityType,
      activity: json,
      receivedAt,
    });
  const messages: PluginInboxMessage[] = [];
  const targetOf = async () => resolvedTarget;

  if (await visibleToInstancePlugins(json, activityType, targetOf)) {
    for (const { plugin, handler } of active) {
      if (plugin.scope === 'instance') messages.push(create(plugin.id, handler.name));
    }
  }

  const actorScoped = active.filter(({ plugin }) => plugin.scope === 'actor');
  const enabledByPlugin = new Map<string, ReadonlyMap<ActorId, PluginEnabledLocalActor>>();
  for (const { plugin } of actorScoped) {
    if (enabledByPlugin.has(plugin.id)) continue;
    const enabled = (await deps.enabledLocalActorsResolver.resolve(PluginId.orThrow(plugin.id))).val;
    enabledByPlugin.set(plugin.id, new Map(enabled.map((actor) => [actor.actorId, actor])));
  }
  const allEnabled = new Map([...enabledByPlugin.values()].flatMap((enabled) => [...enabled]));
  if (allEnabled.size > 0) {
    const candidates = await candidateActors(deps, ctx, activityType, activity, json, allEnabled, targetOf);
    const eligible = await withoutActorsBlockingAuthor(deps, candidates, activity.actorId?.href);
    for (const { plugin, handler } of actorScoped) {
      const enabled = enabledByPlugin.get(plugin.id);
      for (const { actorId } of candidates) {
        if (enabled?.has(actorId) === true && eligible.has(actorId)) {
          messages.push(create(plugin.id, handler.name, actorId));
        }
      }
    }
  }

  for (const batch of splitIntoBatches(messages, bytes)) {
    await deps.queue.sendBatch(batch.map((body) => ({ body, contentType: 'json' as const })));
  }
};

export const withPluginInboxDelivery = <TActivity extends InboxActivity, TResult>(
  activityType: PluginInboxActivityType,
  listener: (ctx: InboxContext<unknown>, activity: TActivity) => Promise<TResult>,
  deps: PluginInboxDeliveryDeps,
) =>
async (ctx: InboxContext<unknown>, activity: TActivity): Promise<TResult> => {
  const target = await resolveTargetBeforeListener(deps, ctx, activityType, activity);
  const result = await listener(ctx, activity);
  try {
    await runWithTimeout(() => deliver(deps, ctx, activityType, activity, target), deps.timeoutMs);
  } catch (error) {
    if (error instanceof PluginTimeoutError) {
      console.warn('iori plugin inbox: delivery timed out, given up.', {
        activityId: activity.id?.href,
        timeoutMs: deps.timeoutMs,
      });
      return result;
    }
    console.error('iori plugin inbox: delivery failed.', {
      activityId: activity.id?.href,
      error: summarizeError(error),
    });
  }
  return result;
};
