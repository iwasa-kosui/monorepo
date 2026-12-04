import { RA } from '@iwasa-kosui/result';

import { PluginNotRegisteredError } from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type {
  PluginEventCursor,
  PluginEventCursorStore,
  PluginEventPosition,
  PluginEventSource,
  PluginFailureRecord,
  PluginFailuresResolver,
} from '../plugin/pluginEventCursor.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

export const PLUGIN_EVENT_FAILURES_LIMIT = 20;

type Input = Readonly<{ actorUserId: UserId; pluginId: string }>;

export type PluginEventPositionView = Readonly<{ occurredAt: string; eventId: string }>;

export type PluginEventHandlerStatus = Readonly<{
  name: string;
  events: readonly string[];
  hasCursor: boolean;
  confirmed: PluginEventPositionView | null;
  delayMs: number | null;
  consecutiveFailures: number;
  inFlight: boolean;
  inFlightSince: string | null;
}>;

export type PluginEventFailureView = Readonly<{
  id: string;
  handlerName: string;
  reason: string;
  skippedFrom: PluginEventPositionView;
  skippedTo: PluginEventPositionView;
  recordedAt: string;
}>;

export type PluginEventHandlersView = Readonly<{
  handlers: readonly PluginEventHandlerStatus[];
  failures: readonly PluginEventFailureView[];
}>;

type Err = NotInstanceAdminError | PluginNotRegisteredError;

export type GetPluginEventHandlersUseCase = UseCase<Input, PluginEventHandlersView, Err>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  cursorStore: Pick<PluginEventCursorStore, 'resolve'>;
  source: Pick<PluginEventSource, 'latestPosition'>;
  pluginFailuresResolver: PluginFailuresResolver;
}>;

const positionView = ({ occurredAt, eventId }: PluginEventPosition): PluginEventPositionView => ({
  occurredAt: new Date(occurredAt).toISOString(),
  eventId,
});

const failureView = (failure: PluginFailureRecord): PluginEventFailureView => ({
  id: failure.id,
  handlerName: failure.handlerName,
  reason: failure.reason,
  skippedFrom: positionView(failure.skippedFrom),
  skippedTo: positionView(failure.skippedTo),
  recordedAt: new Date(failure.recordedAt).toISOString(),
});

const handlerStatus = (
  handler: Readonly<{ name: string; events: readonly string[] }>,
  cursor: PluginEventCursor | undefined,
  latest: PluginEventPosition | undefined,
): PluginEventHandlerStatus => ({
  name: handler.name,
  events: [...handler.events],
  hasCursor: cursor !== undefined,
  confirmed: cursor === undefined ? null : positionView(cursor.confirmed),
  delayMs: cursor === undefined
    ? null
    : Math.max(0, (latest?.occurredAt ?? cursor.confirmed.occurredAt) - cursor.confirmed.occurredAt),
  consecutiveFailures: cursor?.consecutiveFailures ?? 0,
  inFlight: cursor?.inFlightSince !== undefined,
  inFlightSince: cursor?.inFlightSince === undefined ? null : new Date(cursor.inFlightSince).toISOString(),
});

const create = ({
  isInstanceAdmin,
  pluginRegistry,
  cursorStore,
  source,
  pluginFailuresResolver,
}: Deps): GetPluginEventHandlersUseCase => ({
  run: async ({ actorUserId, pluginId }) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined) return RA.err(PluginNotRegisteredError.create(pluginId));
    const handlers = plugin.extensions.events ?? [];
    const cursors = await Promise.all(
      handlers.map((handler) => cursorStore.resolve({ pluginId: plugin.id, handlerName: handler.name })),
    );
    const latest = cursors.some((cursor) => cursor !== undefined) ? await source.latestPosition() : undefined;
    const failures = (await pluginFailuresResolver.resolve({
      pluginId: plugin.id,
      limit: PLUGIN_EVENT_FAILURES_LIMIT,
    })).val;
    return RA.ok(
      {
        handlers: handlers.map((handler, index) => handlerStatus(handler, cursors[index], latest)),
        failures: failures.map(failureView),
      } satisfies PluginEventHandlersView,
    );
  },
});

export const GetPluginEventHandlersUseCase = { create } as const;
