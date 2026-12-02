import type { PluginLogger, PluginScheduledContext, PluginScheduledSlot } from '@iwasa-kosui/iori-plugin-api';

import { createD1Db } from '../adaptor/d1/client.ts';
import type { Agg } from '../domain/aggregate/index.ts';
import type { InstanceTimeZone } from '../domain/instanceSettings/instanceSettings.ts';
import { Instant } from '../domain/instant/instant.ts';
import { type PluginEnabledActorsResolver, PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationStatesResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { installedPluginRegistry } from '../plugin/installedPluginRegistry.ts';
import type { PluginContextFactory } from '../plugin/pluginContext.ts';
import {
  type PluginInvocationPorts,
  preparePluginInvocation,
  runPluginInvocation,
  summarizeError,
} from '../plugin/pluginInvocation.ts';
import { createConsolePluginLogger } from '../plugin/pluginLogger.ts';
import { PluginRegistry, type RegisteredScheduledTask } from '../plugin/pluginRegistry.ts';
import {
  createPluginContextFactoryOf,
  createPluginScheduledEnqueuePorts,
  createPluginScheduledProcessPorts,
} from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { PluginScheduledMessage } from './pluginScheduledMessage.ts';
import type { ScheduledTask } from './scheduledTasks.ts';

const QUEUE_BATCH_MAX_MESSAGES = 100;

export const PLUGIN_SCHEDULED_TIMEOUT_MS = 30 * 1000;

export const PLUGIN_SCHEDULED_STALE_AFTER_MS = {
  everyMinute: 60 * 1000,
  hourly: 30 * 60 * 1000,
  every3Hours: 60 * 60 * 1000,
  daily: 60 * 60 * 1000,
} as const satisfies Record<PluginScheduledSlot, number>;

export type PluginScheduledEnqueuePorts = Readonly<{
  statesResolver: PluginInstallationStatesResolver;
  enabledActorsResolver: PluginEnabledActorsResolver;
  instanceTimeZoneResolver: Agg.Resolver<void, InstanceTimeZone>;
}>;

export type PluginScheduledProcessPorts = PluginInvocationPorts;

const HOUR_MS = 60 * 60 * 1000;

const localHourOf = (epochMs: number, timeZone: InstanceTimeZone): number =>
  Number(Instant.toLocalDateTime(Instant.orThrow(epochMs), timeZone).slice(11, 13));

const onlyAtLocalHour = async (
  scheduled: readonly RegisteredScheduledTask[],
  ports: PluginScheduledEnqueuePorts,
  scheduledTime: number,
): Promise<readonly RegisteredScheduledTask[]> => {
  const timeZone = (await ports.instanceTimeZoneResolver.resolve()).val;
  const hour = localHourOf(scheduledTime, timeZone);
  const previousHour = localHourOf(scheduledTime - HOUR_MS, timeZone);
  const currentHour = hour < previousHour ? hour + 24 : hour;
  return scheduled.filter(({ task }) =>
    task.slot === 'daily'
    && [task.hour, task.hour + 24].some((target) => previousHour < target && target <= currentHour)
  );
};

export const createEnqueuePluginScheduledTask = (
  slot: PluginScheduledSlot,
  registry: PluginRegistry = installedPluginRegistry,
  createPorts: (env: IoriWorkerEnv) => PluginScheduledEnqueuePorts = (env) =>
    createPluginScheduledEnqueuePorts(createD1Db(env.DB), env.DEFAULT_TIME_ZONE),
  now: () => number = Date.now,
): ScheduledTask => ({
  name: `enqueuePluginScheduled(${slot})`,
  run: async ({ env, scheduledTime }) => {
    const scheduled = PluginRegistry.scheduledTasksOf(registry, slot);
    if (scheduled.length === 0) return;
    const ports = createPorts(env);
    const registered = slot === 'daily'
      ? await onlyAtLocalHour(scheduled, ports, scheduledTime.getTime())
      : scheduled;
    if (registered.length === 0) return;
    const states = (await ports.statesResolver.resolve()).val;
    const installationById = new Map(states.map(({ installation }) => [installation.pluginId, installation]));
    const healthById = new Map(states.map(({ health }) => [health.pluginId, health]));
    const at = Instant.orThrow(now());
    const messages: PluginScheduledMessage[] = [];
    for (const { plugin, task } of registered) {
      if (!PluginInstallation.isEnabled(installationById.get(PluginId.orThrow(plugin.id)))) continue;
      if (PluginInstallation.isSuspended(healthById.get(PluginId.orThrow(plugin.id)), at)) continue;
      const base = { pluginId: plugin.id, taskName: task.name, scheduledTime: scheduledTime.getTime() };
      if (task.perActor === true) {
        const actorIds = (await ports.enabledActorsResolver.resolve(PluginId.orThrow(plugin.id))).val;
        messages.push(...actorIds.map((actorId) => PluginScheduledMessage.create({ ...base, actorId })));
      } else {
        messages.push(PluginScheduledMessage.create(base));
      }
    }
    for (let index = 0; index < messages.length; index += QUEUE_BATCH_MAX_MESSAGES) {
      await env.FEDIFY_QUEUE.sendBatch(
        messages.slice(index, index + QUEUE_BATCH_MAX_MESSAGES).map((body) => ({ body, contentType: 'json' as const })),
      );
    }
    if (messages.length > 0) console.info('iori plugin scheduled enqueued.', { slot, messages: messages.length });
  },
});

export const enqueuePluginScheduledEveryMinuteTask = createEnqueuePluginScheduledTask('everyMinute');
export const enqueuePluginScheduledHourlyTask = createEnqueuePluginScheduledTask('hourly');
export const enqueuePluginScheduledEvery3HoursTask = createEnqueuePluginScheduledTask('every3Hours');
export const enqueuePluginScheduledDailyTask = createEnqueuePluginScheduledTask('daily');

export type PluginScheduledQueueMessage = Readonly<{ body: unknown; ack: () => void }>;

export type PluginScheduledDeps = Readonly<{
  registry: PluginRegistry;
  createPorts: (env: IoriWorkerEnv) => PluginScheduledProcessPorts;
  createContext: (env: IoriWorkerEnv) => PluginContextFactory;
  createLogger: (pluginId: string) => PluginLogger;
  now: () => number;
  timeoutMs: number;
}>;

const defaultDeps: PluginScheduledDeps = {
  registry: installedPluginRegistry,
  createPorts: (env) => createPluginScheduledProcessPorts(createD1Db(env.DB), env),
  createContext: createPluginContextFactoryOf,
  createLogger: createConsolePluginLogger,
  now: Date.now,
  timeoutMs: PLUGIN_SCHEDULED_TIMEOUT_MS,
};

const processMessage = async (env: IoriWorkerEnv, body: unknown, deps: PluginScheduledDeps): Promise<void> => {
  const parsed = PluginScheduledMessage.parse(body);
  if (!parsed.ok) {
    console.error('iori plugin scheduled: malformed message dropped.', { error: parsed.err.message });
    return;
  }
  const message = parsed.val;
  const plugin = deps.registry.plugins.get(message.pluginId);
  const task = plugin?.extensions.scheduled?.find((candidate) => candidate.name === message.taskName);
  if (plugin === undefined || task === undefined) {
    console.warn('iori plugin scheduled: message for an unregistered task dropped.', {
      pluginId: message.pluginId,
      taskName: message.taskName,
    });
    return;
  }
  if (deps.now() - message.scheduledTime > PLUGIN_SCHEDULED_STALE_AFTER_MS[task.slot]) {
    console.info('iori plugin scheduled: stale message dropped.', {
      pluginId: plugin.id,
      taskName: task.name,
      scheduledTime: message.scheduledTime,
    });
    return;
  }
  if ((task.perActor === true) !== (message.actorId !== undefined)) {
    console.warn('iori plugin scheduled: message does not match the perActor of the task, dropped.', {
      pluginId: plugin.id,
      taskName: task.name,
    });
    return;
  }

  const ports = deps.createPorts(env);
  const prepared = await preparePluginInvocation(ports, deps, {
    plugin,
    actorId: message.actorId,
    settingsWarning: 'iori plugin scheduled: settings do not satisfy the schema, task skipped.',
    warningFields: { pluginId: plugin.id, taskName: task.name, actorId: message.actorId },
  });
  if (prepared === undefined) return;

  const ctx: PluginScheduledContext = {
    ...deps.createContext(env)({
      plugin,
      actor: prepared.actor,
      settings: prepared.settings,
      secrets: prepared.secrets,
      log: prepared.log,
    }),
    scheduledTime: message.scheduledTime,
  };
  await runPluginInvocation(ports, prepared, () => task.run(ctx), deps, {
    message: 'iori plugin scheduled task failed.',
    fields: { pluginId: plugin.id, taskName: task.name, actorId: message.actorId },
  });
};

export const processPluginScheduledMessages = async (
  env: IoriWorkerEnv,
  messages: readonly PluginScheduledQueueMessage[],
  deps: PluginScheduledDeps = defaultDeps,
): Promise<void> => {
  for (const message of messages) {
    try {
      await processMessage(env, message.body, deps);
    } catch (error) {
      console.error('iori plugin scheduled: failed.', { error: summarizeError(error) });
    } finally {
      message.ack();
    }
  }
};
