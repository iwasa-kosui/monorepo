import type { InboxContext } from '@fedify/fedify';
import type { Create } from '@fedify/vocab';

import type { ActorResolverByUri } from '../../../domain/actor/actor.ts';
import type { ActorId } from '../../../domain/actor/actorId.ts';
import type { BlockResolver } from '../../../domain/block/block.ts';
import type { LocalFollowerActorIdsResolverByActorUri } from '../../../domain/follow/follow.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { type PluginEnabledActorsResolver, PluginId } from '../../../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationStatesResolver,
} from '../../../domain/pluginInstallation/pluginInstallation.ts';
import { PluginInboxMessage } from '../../../plugin/pluginInboxMessage.ts';
import { summarizeError } from '../../../plugin/pluginInvocation.ts';
import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { isBlockedBy } from '../../../useCase/helper/isBlockedBy.ts';
import type { ActorResolverById } from '../../d1/actor/actorResolverById.ts';
import { type AddressedRecipients, extractRecipientActorUris } from '../extractRecipients.ts';

export const PLUGIN_INBOX_ACTIVITY_MAX_BYTES = 100_000;

const QUEUE_BATCH_MAX_MESSAGES = 100;

const PUBLIC_ADDRESSES: ReadonlySet<string> = new Set([
  'https://www.w3.org/ns/activitystreams#Public',
  'as:Public',
  'Public',
]);

export type PluginInboxDeliveryDeps = Readonly<{
  registry: PluginRegistry;
  origin: string;
  statesResolver: PluginInstallationStatesResolver;
  enabledActorsResolver: PluginEnabledActorsResolver;
  actorResolverByUri: ActorResolverByUri;
  actorResolverById: ActorResolverById;
  localFollowerActorIdsResolver: LocalFollowerActorIdsResolverByActorUri;
  blockResolver: BlockResolver;
  queue: Readonly<{
    sendBatch: (messages: Iterable<{ body: PluginInboxMessage; contentType: 'json' }>) => Promise<unknown>;
  }>;
  now: () => number;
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

const isPublic = (json: Json): boolean =>
  addressedObjectsOf(json).some((addressed) =>
    [...idsOf(addressed['to']), ...idsOf(addressed['cc'])].some((id) => PUBLIC_ADDRESSES.has(id))
  );

const urlsOf = (value: unknown): readonly URL[] =>
  idsOf(value).filter((id) => URL.canParse(id)).map((id) => new URL(id));

const addressedOf = (addressed: Json): AddressedRecipients => ({
  toIds: urlsOf(addressed['to']),
  ccIds: urlsOf(addressed['cc']),
  btoIds: urlsOf(addressed['bto']),
  bccIds: urlsOf(addressed['bcc']),
  audienceIds: urlsOf(addressed['audience']),
});

const byteLengthOf = (json: Json): number => new TextEncoder().encode(JSON.stringify(json)).byteLength;

const candidateLocalActorIds = async (
  deps: PluginInboxDeliveryDeps,
  json: Json,
  authorUri: string | undefined,
): Promise<ReadonlySet<ActorId>> => {
  const recipientUris = extractRecipientActorUris(addressedObjectsOf(json).map(addressedOf), deps.origin);
  const recipients = await Promise.all(recipientUris.map(async (uri) => {
    const actor = (await deps.actorResolverByUri.resolve(uri)).val;
    return actor?.type === 'local' ? actor.id : undefined;
  }));
  const followers = authorUri === undefined
    ? []
    : (await deps.localFollowerActorIdsResolver.resolve({ actorUri: authorUri })).val;
  return new Set([...recipients, ...followers].filter((id): id is ActorId => id !== undefined));
};

const withoutActorsBlockingAuthor = async (
  deps: PluginInboxDeliveryDeps,
  actorIds: readonly ActorId[],
  authorUri: string | undefined,
): Promise<ReadonlySet<ActorId>> => {
  const author = authorUri === undefined ? undefined : (await deps.actorResolverByUri.resolve(authorUri)).val;
  const kept = await Promise.all(actorIds.map(async (actorId) => {
    const actor = (await deps.actorResolverById.resolve(actorId)).val;
    if (actor === undefined || actor.type !== 'local') return undefined;
    if (author !== undefined && await isBlockedBy(deps.blockResolver, actor.userId, author.id)) return undefined;
    return actorId;
  }));
  return new Set(kept.filter((id): id is ActorId => id !== undefined));
};

const deliver = async (deps: PluginInboxDeliveryDeps, activity: Create): Promise<void> => {
  const handlers = PluginRegistry.inboxHandlersOf(deps.registry, 'Create');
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
      activityType: 'Create',
      activity: json,
      receivedAt,
    });
  const messages: PluginInboxMessage[] = [];

  if (isPublic(json)) {
    for (const { plugin, handler } of active) {
      if (plugin.scope === 'instance') messages.push(create(plugin.id, handler.name));
    }
  }

  const actorScoped = active.filter(({ plugin }) => plugin.scope === 'actor');
  const enabledByPlugin = new Map<string, ReadonlySet<ActorId>>();
  for (const { plugin } of actorScoped) {
    if (enabledByPlugin.has(plugin.id)) continue;
    enabledByPlugin.set(
      plugin.id,
      new Set((await deps.enabledActorsResolver.resolve(PluginId.orThrow(plugin.id))).val),
    );
  }
  if ([...enabledByPlugin.values()].some((enabled) => enabled.size > 0)) {
    const authorUri = activity.actorId?.href;
    const candidates = await candidateLocalActorIds(deps, json, authorUri);
    const enabledCandidates = [...candidates].filter((actorId) =>
      [...enabledByPlugin.values()].some((enabled) => enabled.has(actorId))
    );
    const eligible = await withoutActorsBlockingAuthor(deps, enabledCandidates, authorUri);
    for (const { plugin, handler } of actorScoped) {
      const enabled = enabledByPlugin.get(plugin.id);
      for (const actorId of enabledCandidates) {
        if (enabled?.has(actorId) === true && eligible.has(actorId)) {
          messages.push(create(plugin.id, handler.name, actorId));
        }
      }
    }
  }

  for (let index = 0; index < messages.length; index += QUEUE_BATCH_MAX_MESSAGES) {
    await deps.queue.sendBatch(
      messages.slice(index, index + QUEUE_BATCH_MAX_MESSAGES).map((body) => ({ body, contentType: 'json' as const })),
    );
  }
};

export const withPluginInboxDelivery = <TResult>(
  onCreate: (ctx: InboxContext<unknown>, activity: Create) => Promise<TResult>,
  deps: PluginInboxDeliveryDeps,
) =>
async (ctx: InboxContext<unknown>, activity: Create): Promise<TResult> => {
  const result = await onCreate(ctx, activity);
  try {
    await deliver(deps, activity);
  } catch (error) {
    console.error('iori plugin inbox: delivery failed.', {
      activityId: activity.id?.href,
      error: summarizeError(error),
    });
  }
  return result;
};
