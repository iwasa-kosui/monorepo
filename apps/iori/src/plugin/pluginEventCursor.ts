import { Result } from '@iwasa-kosui/result';

import type { Agg } from '../domain/aggregate/index.ts';

export const PLUGIN_EVENT_DELIVERY_DELAY_MS = 60 * 1000;

export const PLUGIN_EVENT_IN_FLIGHT_TIMEOUT_MS = 10 * 60 * 1000;

export const PLUGIN_EVENT_MAX_FAILURES = 5;

export type PluginEventPosition = Readonly<{ occurredAt: number; eventId: string }>;

export type PluginEventCursorKey = Readonly<{ pluginId: string; handlerName: string }>;

export type PluginEventCursor =
  & PluginEventCursorKey
  & Readonly<{
    sent: PluginEventPosition;
    confirmed: PluginEventPosition;
    generation: number;
    inFlightSince: number | undefined;
    consecutiveFailures: number;
  }>;

const cutoffPositionOf = (cutoff: number): PluginEventPosition => ({ occurredAt: cutoff, eventId: '' });

const isBefore = (position: PluginEventPosition, other: PluginEventPosition): boolean =>
  position.occurredAt < other.occurredAt
  || (position.occurredAt === other.occurredAt && position.eventId < other.eventId);

const isBehind = (cursor: PluginEventCursor, position: PluginEventPosition): boolean =>
  isBefore(cursor.confirmed, position);

export const PluginEventCursor = {
  cutoffPositionOf,
  isBefore,
  isBehind,
} as const;

export type PluginFailureReason = 'skippedByArchive' | 'skippedAfterConsecutiveFailures';

export type PluginFailure =
  & PluginEventCursorKey
  & Readonly<{
    id: string;
    reason: PluginFailureReason;
    skippedTo: PluginEventPosition;
    recordedAt: number;
  }>;

const skippedByArchive = (
  input: Readonly<{ cursor: PluginEventCursor; position: PluginEventPosition; id: string; at: number }>,
): PluginFailure => ({
  pluginId: input.cursor.pluginId,
  handlerName: input.cursor.handlerName,
  id: input.id,
  reason: 'skippedByArchive',
  skippedTo: input.position,
  recordedAt: input.at,
});

export type PluginFailureSkippedAfterConsecutiveFailures =
  & PluginFailure
  & Readonly<{
    reason: 'skippedAfterConsecutiveFailures';
    generation: number;
    skippedFrom: PluginEventPosition;
  }>;

export type PluginFailureNotAdvancingError = Readonly<{
  type: 'PluginFailureNotAdvancingError';
  message: string;
  detail: { pluginId: string; handlerName: string; skippedFrom: PluginEventPosition; skippedTo: PluginEventPosition };
}>;

export const PluginFailureNotAdvancingError = {
  create: (
    key: PluginEventCursorKey,
    skippedFrom: PluginEventPosition,
    skippedTo: PluginEventPosition,
  ): PluginFailureNotAdvancingError => ({
    type: 'PluginFailureNotAdvancingError',
    message:
      `The skipped position of the handler "${key.handlerName}" of the plugin "${key.pluginId}" is not after the confirmed position.`,
    detail: { pluginId: key.pluginId, handlerName: key.handlerName, skippedFrom, skippedTo },
  }),
} as const;

const skippedAfterConsecutiveFailures = (
  input: Readonly<{
    key: PluginEventCursorKey;
    generation: number;
    skippedFrom: PluginEventPosition;
    skippedTo: PluginEventPosition;
    id: string;
    at: number;
  }>,
): Result<PluginFailureSkippedAfterConsecutiveFailures, PluginFailureNotAdvancingError> =>
  isBefore(input.skippedFrom, input.skippedTo)
    ? Result.ok({
      pluginId: input.key.pluginId,
      handlerName: input.key.handlerName,
      id: input.id,
      reason: 'skippedAfterConsecutiveFailures',
      generation: input.generation,
      skippedFrom: input.skippedFrom,
      skippedTo: input.skippedTo,
      recordedAt: input.at,
    })
    : Result.err(PluginFailureNotAdvancingError.create(input.key, input.skippedFrom, input.skippedTo));

export const PluginFailure = {
  skippedByArchive,
  skippedAfterConsecutiveFailures,
} as const;

export type PluginFailureRecord =
  & PluginEventCursorKey
  & Readonly<{
    id: string;
    reason: string;
    skippedFrom: PluginEventPosition;
    skippedTo: PluginEventPosition;
    recordedAt: number;
  }>;

export type PluginFailuresResolver = Agg.Resolver<
  Readonly<{ pluginId: string; limit: number }>,
  readonly PluginFailureRecord[]
>;

export type PluginEventRecord = Readonly<{
  eventId: string;
  aggregateId: string;
  eventName: string;
  eventPayload: string | null;
  occurredAt: number;
}>;

export type PluginEventCursorStore = Readonly<{
  resolveAll: () => Promise<readonly PluginEventCursor[]>;
  resolve: (key: PluginEventCursorKey) => Promise<PluginEventCursor | undefined>;
  create: (cursor: PluginEventCursor, at: number) => Promise<void>;
  remove: (key: PluginEventCursorKey) => Promise<void>;
  markSent: (
    input: Readonly<{ key: PluginEventCursorKey; generation: number; sent: PluginEventPosition; at: number }>,
  ) => Promise<number | undefined>;
  skipTo: (
    input: Readonly<{ key: PluginEventCursorKey; generation: number; position: PluginEventPosition; at: number }>,
  ) => Promise<boolean>;
  rewind: (input: Readonly<{ key: PluginEventCursorKey; generation: number; at: number }>) => Promise<boolean>;
  advance: (
    input: Readonly<{ key: PluginEventCursorKey; generation: number; confirmed: PluginEventPosition; at: number }>,
  ) => Promise<boolean>;
  recordFailure: (
    input: Readonly<{ key: PluginEventCursorKey; generation: number; at: number }>,
  ) => Promise<number | undefined>;
  finish: (input: Readonly<{ key: PluginEventCursorKey; generation: number; at: number }>) => Promise<void>;
  skipForArchive: (failure: PluginFailure) => Promise<boolean>;
  skipAfterConsecutiveFailures: (failure: PluginFailureSkippedAfterConsecutiveFailures) => Promise<boolean>;
}>;

export type PluginEventSource = Readonly<{
  latestPosition: () => Promise<PluginEventPosition | undefined>;
  readAfter: (
    input: Readonly<{
      after: PluginEventPosition;
      occurredBefore: number;
      eventNames: readonly string[];
      limit: number;
    }>,
  ) => Promise<readonly PluginEventPosition[]>;
  readByIds: (eventIds: readonly string[]) => Promise<readonly PluginEventRecord[]>;
}>;
