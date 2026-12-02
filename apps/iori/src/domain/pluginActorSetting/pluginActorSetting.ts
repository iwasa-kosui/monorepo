import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { ActorId } from '../actor/actorId.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';

const PluginIdSym = Symbol('PluginId');
const pluginIdZodType = z.string().min(1).brand(PluginIdSym).describe('PluginId');
const pluginIdSchema = Schema.create<z.output<typeof pluginIdZodType>, string>(pluginIdZodType);
export type PluginId = z.output<typeof pluginIdZodType>;
export const PluginId = { ...pluginIdSchema } as const;

const settingsValuesZodType = z.record(z.string(), z.unknown()).describe('PluginSettingsValues');
const settingsValuesSchema = Schema.create<
  z.output<typeof settingsValuesZodType>,
  z.input<typeof settingsValuesZodType>
>(settingsValuesZodType);
export type PluginSettingsValues = z.output<typeof settingsValuesZodType>;
export const PluginSettingsValues = { ...settingsValuesSchema } as const;

export type PluginSettingsIssue = Readonly<{ path: readonly (string | number)[]; message: string }>;

export type PluginSettingsInvalidError = Readonly<{
  type: 'PluginSettingsInvalidError';
  message: string;
  detail: { pluginId: string; issues: readonly PluginSettingsIssue[] };
}>;

export const PluginSettingsInvalidError = {
  create: (pluginId: string, issues: readonly PluginSettingsIssue[]): PluginSettingsInvalidError => ({
    type: 'PluginSettingsInvalidError',
    message: `The settings of the plugin "${pluginId}" do not satisfy its schema.`,
    detail: { pluginId, issues },
  }),
} as const;

const zodType = z
  .object({
    pluginId: pluginIdZodType,
    actorId: ActorId.zodType,
    enabled: z.boolean(),
    updatedAt: Instant.zodType,
  })
  .describe('PluginActorSetting');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);
export type PluginActorSetting = z.output<typeof zodType>;

export type PluginActorSettingAggregateId = Readonly<{
  pluginId: PluginId;
  actorId: ActorId;
}>;
export type PluginActorSettingAggregate = Agg.Aggregate<
  PluginActorSettingAggregateId,
  'pluginActorSetting',
  PluginActorSetting
>;

type PluginActorSettingEvent<
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<PluginActorSettingAggregate, PluginActorSetting, TEventName, TEventPayload>;
const PluginActorSettingEvent = AggregateEvent.createFactory<PluginActorSettingAggregate>('pluginActorSetting');

export type PluginActorSettingEnabled = PluginActorSettingEvent<'pluginActorSetting.enabled', PluginActorSetting>;
export type PluginActorSettingDisabled = PluginActorSettingEvent<'pluginActorSetting.disabled', PluginActorSetting>;
export type PluginActorSettingChanged = PluginActorSettingEnabled | PluginActorSettingDisabled;
export type PluginActorSettingSettingsChanged = PluginActorSettingEvent<
  'pluginActorSetting.settingsChanged',
  Readonly<{ pluginId: PluginId; actorId: ActorId; settings: PluginSettingsValues; updatedAt: Instant }>
>;

const toAggregateId = (setting: Pick<PluginActorSetting, 'pluginId' | 'actorId'>): PluginActorSettingAggregateId => ({
  pluginId: setting.pluginId,
  actorId: setting.actorId,
});

const change = (
  input: Readonly<{ pluginId: PluginId; actorId: ActorId; enabled: boolean }>,
  now: Instant,
): PluginActorSettingChanged => {
  const setting = schema.orThrow({ ...input, updatedAt: now });
  return setting.enabled
    ? PluginActorSettingEvent.create(toAggregateId(setting), setting, 'pluginActorSetting.enabled', setting, now)
    : PluginActorSettingEvent.create(toAggregateId(setting), setting, 'pluginActorSetting.disabled', setting, now);
};

const changeSettings = (
  input: Readonly<{ pluginId: PluginId; actorId: ActorId; enabled: boolean; settings: PluginSettingsValues }>,
  now: Instant,
): PluginActorSettingSettingsChanged => {
  const { settings, ...rest } = input;
  const setting = schema.orThrow({ ...rest, updatedAt: now });
  return PluginActorSettingEvent.create(
    toAggregateId(setting),
    setting,
    'pluginActorSetting.settingsChanged',
    {
      pluginId: setting.pluginId,
      actorId: setting.actorId,
      settings: PluginSettingsValues.orThrow(settings),
      updatedAt: now,
    },
    now,
  );
};

const isEnabled = (setting: PluginActorSetting | undefined): boolean => setting?.enabled ?? false;

export type PluginNotFoundError = Readonly<{
  type: 'PluginNotFoundError';
  message: string;
  detail: { pluginId: string };
}>;

export const PluginNotFoundError = {
  create: (pluginId: string): PluginNotFoundError => ({
    type: 'PluginNotFoundError',
    message: `The plugin "${pluginId}" is not found or does not have a per-actor setting.`,
    detail: { pluginId },
  }),
} as const;

export type PluginActorSettingChangedStore = Agg.Store<PluginActorSettingChanged>;
export type PluginActorSettingSettingsChangedStore = Agg.Store<PluginActorSettingSettingsChanged>;
export type PluginActorSettingValues = Readonly<{ pluginId: PluginId; settings: PluginSettingsValues }>;
export type PluginActorSettingValuesResolver = Agg.Resolver<
  Readonly<{ pluginId: PluginId; actorId: ActorId }>,
  PluginSettingsValues
>;
export type PluginActorSettingValuesResolverByActorId = Agg.Resolver<ActorId, readonly PluginActorSettingValues[]>;
export type PluginActorSettingResolver = Agg.Resolver<
  Readonly<{ pluginId: PluginId; actorId: ActorId }>,
  PluginActorSetting | undefined
>;
export type PluginActorSettingsResolverByActorId = Agg.Resolver<ActorId, readonly PluginActorSetting[]>;
export type PluginEnabledActorsResolver = Agg.Resolver<PluginId, readonly ActorId[]>;

export const PluginActorSetting = {
  ...schema,
  change,
  changeSettings,
  isEnabled,
  toAggregateId,
} as const;
