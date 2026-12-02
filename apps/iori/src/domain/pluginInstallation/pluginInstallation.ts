import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import { PluginId } from '../pluginActorSetting/pluginActorSetting.ts';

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
export type PluginInstallationResolver = Agg.Resolver<PluginId, PluginInstallation | undefined>;
export type PluginInstallationsResolver = Agg.Resolver<void, readonly PluginInstallation[]>;

export const PluginInstallation = {
  ...schema,
  change,
  isEnabled,
} as const;
