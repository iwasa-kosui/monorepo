import { PLUGIN_SECRET_NAME_PATTERN } from '@iwasa-kosui/iori-plugin-api';
import type { RA } from '@iwasa-kosui/result';
import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { ActorId } from '../actor/actorId.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import type { UserId } from '../user/userId.ts';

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

const PluginSecretNameSym = Symbol('PluginSecretName');
const secretNameZodType = z.string().regex(PLUGIN_SECRET_NAME_PATTERN).brand(PluginSecretNameSym)
  .describe('PluginSecretName');
const secretNameSchema = Schema.create<z.output<typeof secretNameZodType>, string>(secretNameZodType);
export type PluginSecretName = z.output<typeof secretNameZodType>;
export const PluginSecretName = { ...secretNameSchema } as const;

export const PLUGIN_SECRET_VALUE_MAX_LENGTH = 4096;
const secretValueZodType = z.string().min(1).max(PLUGIN_SECRET_VALUE_MAX_LENGTH).describe('PluginSecretValue');
const secretValueSchema = Schema.create<z.output<typeof secretValueZodType>, string>(secretValueZodType);
export type PluginSecretValue = z.output<typeof secretValueZodType>;
export const PluginSecretValue = { ...secretValueSchema } as const;

export const PLUGIN_ACTOR_SECRET_KEY_VERSION = 1;

export const pluginActorSecretAad = (
  key: Readonly<{ pluginId: string; actorId: string; name: string }>,
): string => `plugin_actor_settings:${key.pluginId}:${key.actorId}:${key.name}:v1`;

const encryptedValueZodType = z.object({
  ciphertext: z.string().min(1),
  iv: z.string().min(1),
  keyVersion: z.number().int().positive(),
}).describe('PluginActorSettingEncryptedValue');
const encryptedValueSchema = Schema.create<
  z.output<typeof encryptedValueZodType>,
  z.input<typeof encryptedValueZodType>
>(encryptedValueZodType);
export type PluginActorSettingEncryptedValue = z.output<typeof encryptedValueZodType>;
export const PluginActorSettingEncryptedValue = { ...encryptedValueSchema } as const;

export type PluginActorSettingEncryptedValues = Readonly<Record<string, PluginActorSettingEncryptedValue>>;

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

export type PluginActorSettingSecretSet = PluginActorSettingEvent<
  'pluginActorSetting.secretSet',
  Readonly<{ pluginId: PluginId; actorId: ActorId; name: PluginSecretName; updatedAt: Instant }>
>;
export type PluginActorSettingSecretDeleted = PluginActorSettingEvent<
  'pluginActorSetting.secretDeleted',
  Readonly<{ pluginId: PluginId; actorId: ActorId; name: PluginSecretName; updatedAt: Instant }>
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

type SecretChangeInput = Readonly<{ pluginId: PluginId; actorId: ActorId; enabled: boolean; name: string }>;

const setSecret = (input: SecretChangeInput, now: Instant): PluginActorSettingSecretSet => {
  const { name, ...rest } = input;
  const setting = schema.orThrow({ ...rest, updatedAt: now });
  return PluginActorSettingEvent.create(
    toAggregateId(setting),
    setting,
    'pluginActorSetting.secretSet',
    { pluginId: setting.pluginId, actorId: setting.actorId, name: PluginSecretName.orThrow(name), updatedAt: now },
    now,
  );
};

const deleteSecret = (input: SecretChangeInput, now: Instant): PluginActorSettingSecretDeleted => {
  const { name, ...rest } = input;
  const setting = schema.orThrow({ ...rest, updatedAt: now });
  return PluginActorSettingEvent.create(
    toAggregateId(setting),
    setting,
    'pluginActorSetting.secretDeleted',
    { pluginId: setting.pluginId, actorId: setting.actorId, name: PluginSecretName.orThrow(name), updatedAt: now },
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

export type PluginSecretsUnavailableError = Readonly<{
  type: 'PluginSecretsUnavailableError';
  message: string;
}>;

export const PluginSecretsUnavailableError = {
  create: (): PluginSecretsUnavailableError => ({
    type: 'PluginSecretsUnavailableError',
    message: 'The encryption key for plugin secrets is not configured or not valid.',
  }),
} as const;

export type PluginActorSettingChangedStore = Agg.Store<PluginActorSettingChanged>;
export type PluginActorSettingSettingsChangedStore = Agg.Store<PluginActorSettingSettingsChanged>;
export type PluginActorSettingSecretSetStore = Readonly<{
  store: (event: PluginActorSettingSecretSet, encrypted: PluginActorSettingEncryptedValue) => RA<void, never>;
}>;
export type PluginActorSettingSecretDeletedStore = Agg.Store<PluginActorSettingSecretDeleted>;
export type PluginActorSettingEncryptedValuesResolver = Agg.Resolver<
  Readonly<{ pluginId: PluginId; actorId: ActorId }>,
  PluginActorSettingEncryptedValues
>;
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
export type PluginEnabledLocalActor = Readonly<{ actorId: ActorId; userId: UserId; uri: string }>;
export type PluginEnabledLocalActorsResolver = Agg.Resolver<PluginId, readonly PluginEnabledLocalActor[]>;

export const PluginActorSetting = {
  ...schema,
  change,
  changeSettings,
  setSecret,
  deleteSecret,
  isEnabled,
  toAggregateId,
} as const;
