import { type RA, Result } from '@iwasa-kosui/result';
import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import { PluginId, PluginSettingsValues } from '../pluginActorSetting/pluginActorSetting.ts';
import type { UserId } from '../user/userId.ts';

const zodType = z
  .object({
    pluginId: PluginId.zodType,
    enabled: z.boolean(),
    updatedAt: Instant.zodType,
  })
  .describe('PluginInstallation');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);
export type PluginInstallation = z.output<typeof zodType>;

export type PluginInstallationAggregate = Agg.Aggregate<PluginId, 'pluginInstallation', PluginInstallation>;

type PluginInstallationEvent<
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<PluginInstallationAggregate, PluginInstallation, TEventName, TEventPayload>;
const PluginInstallationEvent = AggregateEvent.createFactory<PluginInstallationAggregate>('pluginInstallation');

export type PluginInstallationEnabled = PluginInstallationEvent<'pluginInstallation.enabled', PluginInstallation>;
export type PluginInstallationDisabled = PluginInstallationEvent<'pluginInstallation.disabled', PluginInstallation>;
export type PluginInstallationChanged = PluginInstallationEnabled | PluginInstallationDisabled;
export type PluginInstallationSettingsChanged = PluginInstallationEvent<
  'pluginInstallation.settingsChanged',
  Readonly<{ pluginId: PluginId; settings: PluginSettingsValues; updatedAt: Instant }>
>;

export const PLUGIN_FAILURE_SUSPEND_THRESHOLD = 10;
export const PLUGIN_SUSPENSION_MS = 60 * 60 * 1000;
const LAST_ERROR_MAX_LENGTH = 300;

export type PluginInstallationSuspended = PluginInstallationEvent<
  'pluginInstallation.suspended',
  Readonly<{ suspendedUntil: Instant; lastError: string }>
>;

export type PluginInstallationResumed = PluginInstallationEvent<
  'pluginInstallation.resumed',
  Readonly<{ pluginId: PluginId; resumedBy: UserId; resumedAt: Instant; previousSuspendedUntil: Instant }>
>;

export type PluginInstallationHealth = Readonly<{
  pluginId: PluginId;
  consecutiveFailures: number;
  suspendedUntil: Instant | undefined;
}>;

export type SuspendedPluginInstallationHealth = PluginInstallationHealth & Readonly<{ suspendedUntil: Instant }>;

export type PluginInstallationResumption = Readonly<{
  health: PluginInstallationHealth;
  event: PluginInstallationResumed;
}>;

const change = (
  input: Readonly<{ pluginId: PluginId; enabled: boolean }>,
  now: Instant,
): PluginInstallationChanged => {
  const installation = schema.orThrow({ ...input, updatedAt: now });
  return installation.enabled
    ? PluginInstallationEvent.create(
      installation.pluginId,
      installation,
      'pluginInstallation.enabled',
      installation,
      now,
    )
    : PluginInstallationEvent.create(
      installation.pluginId,
      installation,
      'pluginInstallation.disabled',
      installation,
      now,
    );
};

const changeSettings = (
  input: Readonly<{ pluginId: PluginId; enabled: boolean; settings: PluginSettingsValues }>,
  now: Instant,
): PluginInstallationSettingsChanged => {
  const installation = schema.orThrow({ pluginId: input.pluginId, enabled: input.enabled, updatedAt: now });
  return PluginInstallationEvent.create(
    installation.pluginId,
    installation,
    'pluginInstallation.settingsChanged',
    { pluginId: installation.pluginId, settings: PluginSettingsValues.orThrow(input.settings), updatedAt: now },
    now,
  );
};

const suspend = (
  input: Readonly<{ pluginId: PluginId; lastError: string }>,
  now: Instant,
): PluginInstallationSuspended => {
  const installation = schema.orThrow({ pluginId: input.pluginId, enabled: true, updatedAt: now });
  return PluginInstallationEvent.create(
    installation.pluginId,
    installation,
    'pluginInstallation.suspended',
    {
      suspendedUntil: Instant.addDuration(now, PLUGIN_SUSPENSION_MS),
      lastError: input.lastError.slice(0, LAST_ERROR_MAX_LENGTH),
    },
    now,
  );
};

export type PluginNotSuspendedError = Readonly<{
  type: 'PluginNotSuspendedError';
  message: string;
  detail: { pluginId: string };
}>;

export const PluginNotSuspendedError = {
  create: (pluginId: string): PluginNotSuspendedError => ({
    type: 'PluginNotSuspendedError',
    message: `The plugin "${pluginId}" is not suspended.`,
    detail: { pluginId },
  }),
} as const;

const suspendedHealthOf = (event: PluginInstallationSuspended): SuspendedPluginInstallationHealth => ({
  pluginId: event.aggregateId,
  consecutiveFailures: 0,
  suspendedUntil: event.eventPayload.suspendedUntil,
});

const asSuspended = (health: PluginInstallationHealth | undefined): SuspendedPluginInstallationHealth | undefined =>
  health?.suspendedUntil === undefined ? undefined : { ...health, suspendedUntil: health.suspendedUntil };

const isSuspended = (health: PluginInstallationHealth | undefined, now: Instant): boolean =>
  health?.suspendedUntil !== undefined && health.suspendedUntil > now;

const resume = (
  current: PluginInstallation,
  suspended: SuspendedPluginInstallationHealth,
  input: Readonly<{ resumedBy: UserId }>,
  now: Instant,
): Result<PluginInstallationResumption, PluginNotSuspendedError> => {
  if (!isSuspended(suspended, now)) return Result.err(PluginNotSuspendedError.create(suspended.pluginId));
  const installation = schema.orThrow({ pluginId: suspended.pluginId, enabled: current.enabled, updatedAt: now });
  return Result.ok({
    health: { pluginId: suspended.pluginId, consecutiveFailures: 0, suspendedUntil: undefined },
    event: PluginInstallationEvent.create(
      installation.pluginId,
      installation,
      'pluginInstallation.resumed',
      {
        pluginId: installation.pluginId,
        resumedBy: input.resumedBy,
        resumedAt: now,
        previousSuspendedUntil: suspended.suspendedUntil,
      },
      now,
    ),
  });
};

const isEnabled = (installation: PluginInstallation | undefined): boolean => installation?.enabled ?? true;

export type PluginNotRegisteredError = Readonly<{
  type: 'PluginNotRegisteredError';
  message: string;
  detail: { pluginId: string };
}>;

export const PluginNotRegisteredError = {
  create: (pluginId: string): PluginNotRegisteredError => ({
    type: 'PluginNotRegisteredError',
    message: `The plugin "${pluginId}" is not registered.`,
    detail: { pluginId },
  }),
} as const;

export type PluginInstallationChangedStore = Agg.Store<PluginInstallationChanged>;
export type PluginInstallationSettingsChangedStore = Agg.Store<PluginInstallationSettingsChanged>;
export type PluginInstallationSettingsValues = Readonly<{ pluginId: PluginId; settings: PluginSettingsValues }>;
export type PluginInstallationSettingsValuesResolver = Agg.Resolver<PluginId, PluginSettingsValues>;
export type PluginInstallationSettingsValuesListResolver = Agg.Resolver<
  void,
  readonly PluginInstallationSettingsValues[]
>;
export type PluginInstallationResolver = Agg.Resolver<PluginId, PluginInstallation | undefined>;
export type PluginInstallationsResolver = Agg.Resolver<void, readonly PluginInstallation[]>;
export type PluginInstallationState = Readonly<{ installation: PluginInstallation; health: PluginInstallationHealth }>;
export type PluginInstallationStatesResolver = Agg.Resolver<void, readonly PluginInstallationState[]>;
export type PluginInstallationHealthResolver = Agg.Resolver<PluginId, PluginInstallationHealth | undefined>;
export type PluginInstallationHealthsResolver = Agg.Resolver<void, readonly PluginInstallationHealth[]>;
export type PluginInstallationSuspendedStore = Agg.Store<PluginInstallationSuspended>;
export type PluginInstallationResumedStore = Readonly<{
  store: (event: PluginInstallationResumed) => RA<boolean, never>;
}>;
export type PluginFailureCounter = Readonly<{
  recordSuccess: (pluginId: PluginId) => RA<void, never>;
  recordFailure: (pluginId: PluginId, now: Instant) => RA<number, never>;
}>;

export const PluginInstallation = {
  ...schema,
  change,
  changeSettings,
  suspend,
  suspendedHealthOf,
  resume,
  asSuspended,
  isEnabled,
  isSuspended,
} as const;
