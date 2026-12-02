import type { IoriPlugin, PluginEvent, PluginEventHandler, PluginLogger } from '@iwasa-kosui/iori-plugin-api';

import { createD1Db } from '../adaptor/d1/client.ts';
import {
  createD1PluginEventCursorStore,
  createD1PluginEventSource,
} from '../adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { createD1PostsWithAuthorResolverByPostIds } from '../adaptor/d1/post/postWithAuthorBatch.ts';
import type { ActorId } from '../domain/actor/actorId.ts';
import { Instant } from '../domain/instant/instant.ts';
import { PluginActorSetting, PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import { PluginInstallation } from '../domain/pluginInstallation/pluginInstallation.ts';
import { Post, type PostsWithAuthorResolverByPostIds, type PostWithAuthor } from '../domain/post/post.ts';
import { PostId } from '../domain/post/postId.ts';
import { createPluginContextFactoryOf, createPluginScheduledProcessPorts } from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { installedPluginRegistry } from './installedPluginRegistry.ts';
import type { PluginContextFactory } from './pluginContext.ts';
import { toPluginPost } from './pluginContext.ts';
import {
  PLUGIN_EVENT_MAX_FAILURES,
  type PluginEventCursorKey,
  type PluginEventCursorStore,
  type PluginEventRecord,
  type PluginEventSource,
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
}>;

export type PluginEventDeps = Readonly<{
  registry: PluginRegistry;
  createPorts: (env: IoriWorkerEnv) => PluginInvocationPorts;
  createEventPorts: (env: IoriWorkerEnv) => PluginEventProcessPorts;
  createContext: (env: IoriWorkerEnv) => PluginContextFactory;
  createLogger: (pluginId: string) => PluginLogger;
  now: () => number;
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
    };
  },
  createContext: createPluginContextFactoryOf,
  createLogger: createConsolePluginLogger,
  now: Date.now,
  timeoutMs: PLUGIN_EVENT_TIMEOUT_MS,
};

type Recipient = Readonly<{ actorId: ActorId | undefined }> | undefined;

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
): Promise<void> => {
  const key: PluginEventCursorKey = { pluginId: message.pluginId, handlerName: message.handlerName };
  const { generation } = message;
  const pluginId = PluginId.orThrow(plugin.id);
  const deadline = deps.now() + deps.timeoutMs;
  const ports = deps.createPorts(env);

  const records = await eventPorts.source.readByIds(message.eventIds);
  const postIds = records.flatMap((record) => postIdOf(record) ?? []);
  const posts = (await eventPorts.postsResolver.resolve({ postIds, currentActorId: undefined })).val;

  const enabledByActor = new Map<ActorId, boolean>();
  const recipientOf = async (post: PostWithAuthor): Promise<Recipient> => {
    if (plugin.scope === 'instance') return Post.isVisibleToAnonymous(post) ? { actorId: undefined } : undefined;
    let enabled = enabledByActor.get(post.actorId);
    if (enabled === undefined) {
      enabled = PluginActorSetting.isEnabled(
        (await ports.actorSettingResolver.resolve({ pluginId, actorId: post.actorId })).val,
      );
      enabledByActor.set(post.actorId, enabled);
    }
    return enabled ? { actorId: post.actorId } : undefined;
  };

  for (const record of records) {
    const position = { occurredAt: record.occurredAt, eventId: record.eventId };
    const advance = () => eventPorts.cursorStore.advance({ key, generation, confirmed: position, at: deps.now() });
    const postId = postIdOf(record);
    const post = postId === undefined ? undefined : posts.get(postId);
    const recipient =
      post === undefined || record.eventName !== 'post.created' || !handler.events.includes(record.eventName)
        ? undefined
        : await recipientOf(post);
    if (post === undefined || recipient === undefined) {
      if (!await advance()) return;
      continue;
    }

    const remaining = deadline - deps.now();
    if (remaining < PLUGIN_EVENT_MIN_REMAINING_MS) return;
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
        return;
      }
      console.error('iori plugin events: the invocation could not be prepared, event skipped.', {
        pluginId: plugin.id,
        handlerName: handler.name,
        eventId: record.eventId,
        actorId: recipient.actorId,
      });
      if (!await advance()) return;
      continue;
    }

    const event: PluginEvent = {
      id: record.eventId,
      name: 'post.created',
      occurredAt: new Date(record.occurredAt).toISOString(),
      post: toPluginPost(env.ORIGIN, post),
    };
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
    if (succeeded) {
      if (!await advance()) return;
      continue;
    }
    const failures = await eventPorts.cursorStore.recordFailure({ key, generation, at: deps.now() });
    if (failures !== undefined && failures >= PLUGIN_EVENT_MAX_FAILURES) {
      console.error('iori plugin events: gave up on the event after consecutive failures, skipped.', {
        pluginId: plugin.id,
        handlerName: handler.name,
        eventId: record.eventId,
        failures,
      });
      await advance();
    }
    return;
  }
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
  try {
    await deliver(env, message, plugin, handler, deps, eventPorts);
  } finally {
    await eventPorts.cursorStore.finish({ key, generation: message.generation, at: deps.now() });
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
