import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import type { Instant } from '../instant/instant.ts';

const fallbackTimeZone = 'UTC';

const isValidTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const localeValues = ['ja'] as const;
const localeZodType = z.enum(localeValues).describe('InstanceLocale');
const localeSchema = Schema.create<z.output<typeof localeZodType>, z.input<typeof localeZodType>>(localeZodType);
export type InstanceLocale = z.output<typeof localeZodType>;
export const InstanceLocale = {
  ...localeSchema,
  values: localeValues,
  fallback: 'ja' satisfies InstanceLocale,
} as const;

const timeZoneZodType = z.string().refine(isValidTimeZone, 'timeZone must be an IANA time zone name').describe(
  'InstanceTimeZone',
);
const timeZoneSchema = Schema.create<z.output<typeof timeZoneZodType>, z.input<typeof timeZoneZodType>>(
  timeZoneZodType,
);
export type InstanceTimeZone = z.output<typeof timeZoneZodType>;
export const InstanceTimeZone = {
  ...timeZoneSchema,
  isValid: isValidTimeZone,
  fallback: fallbackTimeZone,
  resolveDefault: (candidate: string | undefined): InstanceTimeZone =>
    candidate !== undefined && isValidTimeZone(candidate) ? candidate : fallbackTimeZone,
} as const;

const zodType = z
  .object({
    siteName: z.string().trim().min(1).max(100),
    siteDescription: z.string().max(500),
    aboutText: z.string().max(10000),
    timeZone: timeZoneZodType,
    locale: localeZodType,
    /** AI エージェントの bot の人格文（物の見方や文体）。空なら、コードにある中立の文面を使う */
    botPersona: z.string().max(10000),
  })
  .describe('InstanceSettings');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);
export type InstanceSettings = z.output<typeof zodType>;

export type InstanceSettingsAggregateId = Readonly<{
  id: 1;
}>;
export type InstanceSettingsAggregate = Agg.Aggregate<
  InstanceSettingsAggregateId,
  'instanceSettings',
  InstanceSettings
>;
const aggregateId: InstanceSettingsAggregateId = { id: 1 };

type InstanceSettingsEvent<
  TAggregateState extends Agg.InferState<InstanceSettingsAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<InstanceSettingsAggregate, TAggregateState, TEventName, TEventPayload>;
const InstanceSettingsEvent = AggregateEvent.createFactory<InstanceSettingsAggregate>('instanceSettings');

export type InstanceSettingsSaved = InstanceSettingsEvent<
  InstanceSettings,
  'instanceSettings.saved',
  InstanceSettings
>;

const createDefault = (
  origin: string,
  defaultTimeZone: string | undefined,
): InstanceSettings =>
  schema.orThrow({
    siteName: new URL(origin).hostname.slice(0, 100),
    siteDescription: '',
    aboutText: '',
    timeZone: InstanceTimeZone.resolveDefault(defaultTimeZone),
    locale: InstanceLocale.fallback,
    botPersona: '',
  });

const save = (input: InstanceSettings, now: Instant): InstanceSettingsSaved => {
  const settings = schema.orThrow(input);
  return InstanceSettingsEvent.create(aggregateId, settings, 'instanceSettings.saved', settings, now);
};

/**
 * 誰にでも見せてよい設定。bot の人格文は、画面や API の表示に使う値ではなく bot への指示なので、管理者以外には見せない。
 */
export type PublicInstanceSettings = Omit<InstanceSettings, 'botPersona'>;

const toPublic = ({ botPersona: _botPersona, ...settings }: InstanceSettings): PublicInstanceSettings => settings;

export type InstanceSettingsSavedStore = Agg.Store<InstanceSettingsSaved>;
export type InstanceSettingsResolver = Agg.Resolver<void, InstanceSettings | undefined>;

export const InstanceSettings = {
  ...schema,
  createDefault,
  save,
  toPublic,
} as const;
