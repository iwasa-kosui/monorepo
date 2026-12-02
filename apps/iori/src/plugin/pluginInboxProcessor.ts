import type { PluginInboxContext, PluginLogger } from '@iwasa-kosui/iori-plugin-api';

import { createD1Db } from '../adaptor/d1/client.ts';
import { createPluginContextFactoryOf, createPluginScheduledProcessPorts } from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { installedPluginRegistry } from './installedPluginRegistry.ts';
import type { PluginContextFactory } from './pluginContext.ts';
import { PluginInboxMessage } from './pluginInboxMessage.ts';
import {
  type PluginInvocationPorts,
  preparePluginInvocation,
  runPluginInvocation,
  summarizeError,
} from './pluginInvocation.ts';
import { createConsolePluginLogger } from './pluginLogger.ts';
import type { PluginRegistry } from './pluginRegistry.ts';

export const PLUGIN_INBOX_TIMEOUT_MS = 30 * 1000;

export const PLUGIN_INBOX_STALE_AFTER_MS = 60 * 60 * 1000;

export type PluginInboxQueueMessage = Readonly<{ body: unknown; ack: () => void }>;

export type PluginInboxDeps = Readonly<{
  registry: PluginRegistry;
  createPorts: (env: IoriWorkerEnv) => PluginInvocationPorts;
  createContext: (env: IoriWorkerEnv) => PluginContextFactory;
  createLogger: (pluginId: string) => PluginLogger;
  now: () => number;
  timeoutMs: number;
}>;

const defaultDeps: PluginInboxDeps = {
  registry: installedPluginRegistry,
  createPorts: (env) => createPluginScheduledProcessPorts(createD1Db(env.DB), env),
  createContext: createPluginContextFactoryOf,
  createLogger: createConsolePluginLogger,
  now: Date.now,
  timeoutMs: PLUGIN_INBOX_TIMEOUT_MS,
};

const processMessage = async (env: IoriWorkerEnv, body: unknown, deps: PluginInboxDeps): Promise<void> => {
  const parsed = PluginInboxMessage.parse(body);
  if (!parsed.ok) {
    console.error('iori plugin inbox: malformed message dropped.', { error: parsed.err.message });
    return;
  }
  const message = parsed.val;
  const plugin = deps.registry.plugins.get(message.pluginId);
  const handler = plugin?.extensions.activityPub?.inbox?.find((candidate) =>
    candidate.name === message.handlerName && candidate.types.includes(message.activityType)
  );
  if (plugin === undefined || handler === undefined) {
    console.warn('iori plugin inbox: message for an unregistered handler dropped.', {
      pluginId: message.pluginId,
      handlerName: message.handlerName,
    });
    return;
  }
  if (deps.now() - message.receivedAt > PLUGIN_INBOX_STALE_AFTER_MS) {
    console.warn('iori plugin inbox: stale message dropped.', {
      pluginId: plugin.id,
      handlerName: handler.name,
      receivedAt: message.receivedAt,
    });
    return;
  }
  if ((plugin.scope === 'actor') !== (message.actorId !== undefined)) {
    console.warn('iori plugin inbox: message does not match the scope of the plugin, dropped.', {
      pluginId: plugin.id,
      handlerName: handler.name,
    });
    return;
  }

  const ports = deps.createPorts(env);
  const prepared = await preparePluginInvocation(ports, deps, {
    plugin,
    actorId: message.actorId,
    settingsWarning: 'iori plugin inbox: settings do not satisfy the schema, handler skipped.',
    warningFields: { pluginId: plugin.id, handlerName: handler.name, actorId: message.actorId },
  });
  if (prepared === undefined) return;

  const ctx: PluginInboxContext = {
    ...deps.createContext(env)({
      plugin,
      actor: prepared.actor,
      settings: prepared.settings,
      secrets: prepared.secrets,
      log: prepared.log,
    }),
    activityType: message.activityType,
    receivedAt: new Date(message.receivedAt),
  };
  await runPluginInvocation(ports, prepared, () => handler.observe(message.activity, ctx), deps, {
    message: 'iori plugin inbox handler failed.',
    fields: { pluginId: plugin.id, handlerName: handler.name, actorId: message.actorId },
  });
};

export const processPluginInboxMessages = async (
  env: IoriWorkerEnv,
  messages: readonly PluginInboxQueueMessage[],
  deps: PluginInboxDeps = defaultDeps,
): Promise<void> => {
  for (const message of messages) {
    try {
      await processMessage(env, message.body, deps);
    } catch (error) {
      console.error('iori plugin inbox: failed.', { error: summarizeError(error) });
    } finally {
      message.ack();
    }
  }
};
