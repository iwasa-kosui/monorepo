import z from 'zod/v4';

import { checkPluginSettingsSchema } from './settingsSchema.js';
import { API_VERSION_RANGE_PATTERN } from './version.js';

export const PLUGIN_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type PluginScope = 'instance' | 'actor';
export type PluginRouteMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type PluginRouteAuth = 'public' | 'actor' | 'admin';

export type PluginLogger = Readonly<{
  info: (message: string, fields?: Readonly<Record<string, unknown>>) => void;
  warn: (message: string, fields?: Readonly<Record<string, unknown>>) => void;
  error: (message: string, fields?: Readonly<Record<string, unknown>>) => void;
}>;

export type PluginSettingsDeclaration = Readonly<{
  instance?: z.ZodObject;
  actor?: z.ZodObject;
}>;

export type PluginSettingsValues = Readonly<Record<string, unknown>>;

export type PluginSettings<TInstance = PluginSettingsValues, TActor = PluginSettingsValues> = Readonly<{
  instance: TInstance;
  actor?: TActor;
}>;

type EmptySettingsValues = Readonly<Record<string, never>>;

export type PluginSettingsOf<TDeclaration extends PluginSettingsDeclaration> = PluginSettings<
  TDeclaration extends { instance: infer TInstance extends z.ZodType } ? z.output<TInstance> : EmptySettingsValues,
  TDeclaration extends { actor: infer TActor extends z.ZodType } ? z.output<TActor> : EmptySettingsValues
>;

export type PluginRouteContext<TSettings = PluginSettings> = Readonly<{
  plugin: Readonly<{ id: string }>;
  actor?: Readonly<{ id: string; username: string }>;
  settings: TSettings;
  log: PluginLogger;
}>;

export type PluginRoute<TSettings = PluginSettings> = Readonly<{
  method: PluginRouteMethod;
  path: string;
  auth: PluginRouteAuth;
  handle: (request: Request, ctx: PluginRouteContext<TSettings>) => Response | Promise<Response>;
}>;

const scheduledSlotsWithoutHour = ['everyMinute', 'hourly', 'every3Hours'] as const;

export type PluginScheduledSlot = typeof scheduledSlotsWithoutHour[number] | 'daily';

export type PluginScheduledContext<TSettings = PluginSettings> = Readonly<{
  plugin: Readonly<{ id: string }>;
  actor?: Readonly<{ id: string; username: string }>;
  settings: TSettings;
  scheduledTime: number;
  log: PluginLogger;
}>;

type PluginScheduledTaskBase<TSettings> = Readonly<{
  name: string;
  perActor?: boolean;
  run: (ctx: PluginScheduledContext<TSettings>) => void | Promise<void>;
}>;

export type PluginScheduledTask<TSettings = PluginSettings> =
  | (PluginScheduledTaskBase<TSettings> & Readonly<{ slot: typeof scheduledSlotsWithoutHour[number]; hour?: never }>)
  | (PluginScheduledTaskBase<TSettings> & Readonly<{ slot: 'daily'; hour: number }>);

export type PluginExtensions<TSettings = PluginSettings> = Readonly<{
  routes?: readonly PluginRoute<TSettings>[];
  scheduled?: readonly PluginScheduledTask<TSettings>[];
}>;

type PluginDefinitionOf<TDeclaration extends PluginSettingsDeclaration, TSettings> = Readonly<{
  id: string;
  apiVersion: string;
  scope: PluginScope;
  settings?: TDeclaration;
  extensions: PluginExtensions<TSettings>;
}>;

export type PluginDefinition = PluginDefinitionOf<PluginSettingsDeclaration, PluginSettings>;

export type IoriPlugin = PluginDefinition;

const isFunction = (value: unknown): value is (...args: never[]) => unknown => typeof value === 'function';

const routeSchema = z.strictObject({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  path: z.string(),
  auth: z.enum(['public', 'actor', 'admin']),
  handle: z.custom<PluginRoute['handle']>(isFunction, 'handle must be a function'),
});

const scheduledTaskBaseShape = {
  name: z.string().regex(PLUGIN_ID_PATTERN, 'name must be lowercase letters, digits and single hyphens between them'),
  perActor: z.boolean().optional(),
  run: z.custom<PluginScheduledTask['run']>(isFunction, 'run must be a function'),
};

const scheduledTaskSchema = z.discriminatedUnion('slot', [
  z.strictObject({ ...scheduledTaskBaseShape, slot: z.enum(scheduledSlotsWithoutHour) }),
  z.strictObject({
    ...scheduledTaskBaseShape,
    slot: z.literal('daily'),
    hour: z.number().int().min(0).max(23),
  }),
]);

const settingsObjectSchema = z.unknown().superRefine((value, ctx) => {
  const checked = checkPluginSettingsSchema(value);
  if (checked.ok) return;
  for (const message of checked.issues) ctx.addIssue({ code: 'custom', message });
});

const pluginSchema = z.strictObject({
  id: z.string().regex(PLUGIN_ID_PATTERN, 'id must be lowercase letters, digits and single hyphens between them'),
  apiVersion: z.string().regex(API_VERSION_RANGE_PATTERN, 'apiVersion must be a caret range such as ^0.1.0'),
  scope: z.enum(['instance', 'actor']),
  settings: z.strictObject({
    instance: settingsObjectSchema.optional(),
    actor: settingsObjectSchema.optional(),
  }).optional(),
  extensions: z.strictObject({
    routes: z.array(routeSchema).optional(),
    scheduled: z.array(scheduledTaskSchema).optional(),
  }),
}).superRefine((plugin, ctx) => {
  if (plugin.scope !== 'actor' && plugin.settings?.actor !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['settings', 'actor'],
      message: 'actor settings can be declared only by a plugin whose scope is "actor"',
    });
  }
});

export type PluginDeclarationCheck =
  | Readonly<{ ok: true }>
  | Readonly<{ ok: false; issues: readonly string[] }>;

export const checkPluginDeclaration = (input: unknown): PluginDeclarationCheck => {
  const parsed = pluginSchema.safeParse(input);
  if (parsed.success) return { ok: true };
  return {
    ok: false,
    issues: parsed.error.issues.map((issue) =>
      issue.path.length === 0 ? issue.message : `${issue.path.join('.')}: ${issue.message}`
    ),
  };
};

export const definePlugin = <TDeclaration extends PluginSettingsDeclaration = PluginSettingsDeclaration>(
  definition: PluginDefinitionOf<TDeclaration, PluginSettingsOf<TDeclaration>>,
): IoriPlugin => {
  const checked = checkPluginDeclaration(definition);
  if (!checked.ok) {
    throw new Error(`Invalid plugin declaration: ${checked.issues.join('; ')}`);
  }
  return definition as unknown as IoriPlugin;
};

export type IoriConfig = Readonly<{
  plugins: readonly IoriPlugin[];
}>;

export const defineConfig = (config: IoriConfig): IoriConfig => config;
