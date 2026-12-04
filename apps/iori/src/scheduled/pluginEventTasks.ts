import { createD1Db } from '../adaptor/d1/client.ts';
import { Instant } from '../domain/instant/instant.ts';
import { PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationStatesResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { installedPluginRegistry } from '../plugin/installedPluginRegistry.ts';
import { domainEventNamesOf } from '../plugin/pluginEventCatalog.ts';
import {
  PLUGIN_EVENT_DELIVERY_DELAY_MS,
  PLUGIN_EVENT_IN_FLIGHT_TIMEOUT_MS,
  type PluginEventCursor,
  type PluginEventCursorKey,
  type PluginEventCursorStore,
  type PluginEventPosition,
  type PluginEventSource,
} from '../plugin/pluginEventCursor.ts';
import { PLUGIN_EVENT_BATCH_SIZE, PluginEventMessage } from '../plugin/pluginEventMessage.ts';
import { summarizeError } from '../plugin/pluginInvocation.ts';
import { PluginRegistry, type RegisteredEventHandler } from '../plugin/pluginRegistry.ts';
import { createPluginEventEnqueuePorts } from '../runtime/pluginRuntime.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import type { ScheduledTask } from './scheduledTasks.ts';

const QUEUE_BATCH_MAX_MESSAGES = 100;

export type PluginEventEnqueuePorts = Readonly<{
  statesResolver: PluginInstallationStatesResolver;
  cursorStore: PluginEventCursorStore;
  source: PluginEventSource;
}>;

const cursorKeyOf = ({ pluginId, handlerName }: PluginEventCursorKey): string => `${pluginId}\u0000${handlerName}`;

type PendingMessage = Readonly<{ key: PluginEventCursorKey; generation: number; body: PluginEventMessage }>;

export const createEnqueuePluginEventsTask = (
  registry: PluginRegistry = installedPluginRegistry,
  createPorts: (env: IoriWorkerEnv) => PluginEventEnqueuePorts = (env) =>
    createPluginEventEnqueuePorts(createD1Db(env.DB)),
  now: () => number = Date.now,
): ScheduledTask => ({
  name: 'enqueuePluginEvents',
  run: async ({ env }) => {
    const handlers = PluginRegistry.eventHandlersOf(registry);
    if (handlers.length === 0) return;
    const ports = createPorts(env);
    const at = now();
    const states = (await ports.statesResolver.resolve()).val;
    const installationById = new Map(states.map(({ installation }) => [installation.pluginId, installation]));
    const healthById = new Map(states.map(({ health }) => [health.pluginId, health]));
    const isEnabled = ({ plugin }: RegisteredEventHandler): boolean =>
      PluginInstallation.isEnabled(installationById.get(PluginId.orThrow(plugin.id)));
    const isSuspended = ({ plugin }: RegisteredEventHandler): boolean =>
      PluginInstallation.isSuspended(healthById.get(PluginId.orThrow(plugin.id)), Instant.orThrow(at));
    const disabled = handlers.filter((registered) => !isEnabled(registered));
    const active = handlers.filter((registered) => isEnabled(registered) && !isSuspended(registered));
    if (active.length === 0 && disabled.length === 0) return;

    const cursors = new Map((await ports.cursorStore.resolveAll()).map((cursor) => [cursorKeyOf(cursor), cursor]));
    for (const { plugin, handler } of disabled) {
      const key = { pluginId: plugin.id, handlerName: handler.name };
      if (!cursors.has(cursorKeyOf(key))) continue;
      try {
        await ports.cursorStore.remove(key);
      } catch (error) {
        console.error('iori plugin events: failed to remove the cursor.', { ...key, error: summarizeError(error) });
      }
    }
    if (active.length === 0) return;

    const pending: PendingMessage[] = [];
    let latest: PluginEventPosition | undefined;
    for (const { plugin, handler } of active) {
      const key = { pluginId: plugin.id, handlerName: handler.name };
      try {
        let cursor: PluginEventCursor | undefined = cursors.get(cursorKeyOf(key));
        if (cursor === undefined) {
          latest ??= await ports.source.latestPosition() ?? { occurredAt: at, eventId: '' };
          await ports.cursorStore.create({
            ...key,
            sent: latest,
            confirmed: latest,
            generation: 0,
            inFlightSince: undefined,
            consecutiveFailures: 0,
          }, at);
          continue;
        }
        if (cursor.inFlightSince !== undefined) {
          if (at - cursor.inFlightSince <= PLUGIN_EVENT_IN_FLIGHT_TIMEOUT_MS) continue;
          if (!await ports.cursorStore.rewind({ key, generation: cursor.generation, at })) continue;
          cursor = { ...cursor, generation: cursor.generation + 1, sent: cursor.confirmed, inFlightSince: undefined };
        }
        const occurredBefore = at - PLUGIN_EVENT_DELIVERY_DELAY_MS;
        const events = await ports.source.readAfter({
          after: cursor.confirmed,
          occurredBefore,
          eventNames: domainEventNamesOf(handler.events),
          limit: PLUGIN_EVENT_BATCH_SIZE,
        });
        const last = events.at(-1);
        if (last === undefined) {
          if (occurredBefore > cursor.confirmed.occurredAt) {
            await ports.cursorStore.skipTo({
              key,
              generation: cursor.generation,
              position: { occurredAt: occurredBefore, eventId: '' },
              at,
            });
          }
          continue;
        }
        const generation = await ports.cursorStore.markSent({
          key,
          generation: cursor.generation,
          sent: { occurredAt: last.occurredAt, eventId: last.eventId },
          at,
        });
        if (generation === undefined) continue;
        pending.push({
          key,
          generation,
          body: PluginEventMessage.create({ ...key, generation, eventIds: events.map(({ eventId }) => eventId) }),
        });
      } catch (error) {
        console.error('iori plugin events: failed to prepare the delivery.', { ...key, error: summarizeError(error) });
      }
    }

    for (let index = 0; index < pending.length; index += QUEUE_BATCH_MAX_MESSAGES) {
      const chunk = pending.slice(index, index + QUEUE_BATCH_MAX_MESSAGES);
      try {
        await env.FEDIFY_QUEUE.sendBatch(chunk.map(({ body }) => ({ body, contentType: 'json' as const })));
      } catch (error) {
        console.error('iori plugin events: failed to enqueue.', {
          messages: chunk.length,
          error: summarizeError(error),
        });
        for (const { key, generation } of chunk) {
          await ports.cursorStore.rewind({ key, generation, at }).catch(() => false);
        }
      }
    }
    if (pending.length > 0) console.info('iori plugin events enqueued.', { messages: pending.length });
  },
});

export const enqueuePluginEventsTask = createEnqueuePluginEventsTask();
