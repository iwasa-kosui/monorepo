import z from 'zod/v4';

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

export type PluginRouteContext = Readonly<{
  plugin: Readonly<{ id: string }>;
  actor?: Readonly<{ id: string; username: string }>;
  log: PluginLogger;
}>;

export type PluginRoute = Readonly<{
  method: PluginRouteMethod;
  path: string;
  auth: PluginRouteAuth;
  handle: (request: Request, ctx: PluginRouteContext) => Response | Promise<Response>;
}>;

export type PluginScheduledSlot = 'everyMinute' | 'every3Hours';

export type PluginScheduledContext = Readonly<{
  plugin: Readonly<{ id: string }>;
  actor?: Readonly<{ id: string; username: string }>;
  scheduledTime: number;
  log: PluginLogger;
}>;

export type PluginScheduledTask = Readonly<{
  name: string;
  slot: PluginScheduledSlot;
  perActor?: boolean;
  run: (ctx: PluginScheduledContext) => void | Promise<void>;
}>;

export type PluginExtensions = Readonly<{
  routes?: readonly PluginRoute[];
  scheduled?: readonly PluginScheduledTask[];
}>;

export type PluginDefinition = Readonly<{
  id: string;
  apiVersion: string;
  scope: PluginScope;
  extensions: PluginExtensions;
}>;

export type IoriPlugin = PluginDefinition;

const isFunction = (value: unknown): value is (...args: never[]) => unknown => typeof value === 'function';

const routeSchema = z.strictObject({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  path: z.string(),
  auth: z.enum(['public', 'actor', 'admin']),
  handle: z.custom<PluginRoute['handle']>(isFunction, 'handle must be a function'),
});

const scheduledTaskSchema = z.strictObject({
  name: z.string().regex(PLUGIN_ID_PATTERN, 'name must be lowercase letters, digits and single hyphens between them'),
  slot: z.enum(['everyMinute', 'every3Hours']),
  perActor: z.boolean().optional(),
  run: z.custom<PluginScheduledTask['run']>(isFunction, 'run must be a function'),
});

const pluginSchema = z.strictObject({
  id: z.string().regex(PLUGIN_ID_PATTERN, 'id must be lowercase letters, digits and single hyphens between them'),
  apiVersion: z.string().regex(API_VERSION_RANGE_PATTERN, 'apiVersion must be a caret range such as ^0.1.0'),
  scope: z.enum(['instance', 'actor']),
  extensions: z.strictObject({
    routes: z.array(routeSchema).optional(),
    scheduled: z.array(scheduledTaskSchema).optional(),
  }),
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

export const definePlugin = (definition: PluginDefinition): IoriPlugin => {
  const checked = checkPluginDeclaration(definition);
  if (!checked.ok) {
    throw new Error(`Invalid plugin declaration: ${checked.issues.join('; ')}`);
  }
  return definition;
};

export type IoriConfig = Readonly<{
  plugins: readonly IoriPlugin[];
}>;

export const defineConfig = (config: IoriConfig): IoriConfig => config;
