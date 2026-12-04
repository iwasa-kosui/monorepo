import type { BatchItem, BatchResponse } from 'drizzle-orm/batch';
import type { BaseSQLiteDatabase, SQLiteTable } from 'drizzle-orm/sqlite-core';
import z from 'zod/v4';

import { checkPluginSettingsSchema } from './settingsSchema.js';
import { API_VERSION_RANGE_PATTERN } from './version.js';

export const PLUGIN_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const PLUGIN_SECRET_NAME_PATTERN = /^[A-Z0-9]+(?:_[A-Z0-9]+)*$/;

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

export type PluginSecretsDeclaration = Readonly<{
  instance?: readonly string[];
  actor?: readonly string[];
}>;

export type PluginSecrets<TName extends string = string> = Readonly<{
  get(name: TName): Promise<string | undefined>;
}>;

export type PluginSecretNamesOf<TDeclaration extends PluginSecretsDeclaration> =
  | (TDeclaration extends { instance: readonly (infer TName extends string)[] } ? TName : never)
  | (TDeclaration extends { actor: readonly (infer TName extends string)[] } ? TName : never);

export const pluginInstanceSecretEnvName = (pluginId: string, name: string): string =>
  `PLUGIN_${pluginId.toUpperCase().replaceAll('-', '_')}__${name}`;

export const pluginTablePrefix = (id: string): string => `plugin_${id.replaceAll('-', '_')}__`;

const pluginCapabilities = ['fetch', 'db', 'core.read'] as const;

export type PluginCapability = typeof pluginCapabilities[number];

export type PluginFetchInit = Readonly<{
  method?: 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Readonly<Record<string, string>>;
  body?: string;
}>;

export type PluginFetch = (url: string | URL, init?: PluginFetchInit) => Promise<Response>;

export type PluginFetchErrorReason =
  | 'capability_missing'
  | 'limit_exceeded'
  | 'invalid_url'
  | 'blocked_url'
  | 'too_many_redirects'
  | 'too_large'
  | 'timeout'
  | 'network';

export class PluginFetchError extends Error {
  override readonly name = 'PluginFetchError';
  readonly reason: PluginFetchErrorReason;

  constructor(reason: PluginFetchErrorReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

export type PluginSchemaDeclaration = Readonly<Record<string, SQLiteTable>>;

export type PluginDb<TSchema extends Record<string, unknown> = PluginSchemaDeclaration> =
  & BaseSQLiteDatabase<'async', unknown, TSchema>
  & Readonly<{
    batch: <U extends BatchItem<'sqlite'>, T extends Readonly<[U, ...U[]]>>(batch: T) => Promise<BatchResponse<T>>;
  }>;

export type PluginDbErrorReason = 'capability_missing' | 'limit_exceeded' | 'unsupported_operation';

export class PluginDbError extends Error {
  override readonly name = 'PluginDbError';
  readonly reason: PluginDbErrorReason;

  constructor(reason: PluginDbErrorReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

export const pluginDbErrorOf = (error: unknown): PluginDbError | undefined => {
  if (error instanceof PluginDbError) return error;
  const cause = error instanceof Error ? error.cause : undefined;
  return cause instanceof PluginDbError ? cause : undefined;
};

export type PluginPostVisibility = 'public' | 'unlisted' | 'private' | 'direct';

export type PluginPost = Readonly<{
  id: string;
  actorId: string;
  uri: string;
  url: string | null;
  content: string;
  visibility: PluginPostVisibility | null;
  summary: string | null;
  sensitive: boolean;
  createdAt: string;
  editedAt: string | null;
  inReplyToUri: string | null;
  author: Readonly<{
    actorId: string;
    /** ドメインを含まない名前。名前を取得できていないリモートのアクターでは 'unknown'。名前の有無は acct が null かで判定し、アクターの区別には uri を使う */
    username: string;
    /** アクターの ActivityPub の id。全アクターにあり一意 */
    uri: string;
    /** 表示用の名前。ローカルのアクターは名前、リモートのアクターは名前@サーバー名。サーバー名は url か uri のホストなので WebFinger の acct と異なることがある。名前かサーバー名を取得できていないときは null */
    acct: string | null;
  }>;
  images: readonly Readonly<{ url: string; altText: string | null; mediaType: string | null }>[];
  likeCount: number;
  repostCount: number;
}>;

export type PluginActor = Readonly<{
  actorId: string;
  /** ドメインを含まない名前。名前を取得できていないリモートのアクターでは null。アクターの区別には uri を使う */
  username: string | null;
  /** アクターの ActivityPub の id。全アクターにあり一意 */
  uri: string;
  /** 表示用の名前。ローカルのアクターは名前、リモートのアクターは名前@サーバー名。サーバー名は url か uri のホストなので WebFinger の acct と異なることがある。名前かサーバー名を取得できていないときは null */
  acct: string | null;
}>;

export type PluginTimelineItem =
  | Readonly<{ type: 'post'; cursor: string; post: PluginPost }>
  | Readonly<{
    type: 'repost';
    cursor: string;
    post: PluginPost;
    repostedBy: PluginActor;
  }>;

export type PluginCore = Readonly<{
  getPosts: (postIds: readonly string[]) => Promise<PluginPost[]>;
  getThread: (
    postId: string,
  ) => Promise<{ post: PluginPost | null; ancestors: PluginPost[]; descendants: PluginPost[] }>;
  getHomeTimeline: (options?: { limit?: number; olderThan?: string }) => Promise<PluginTimelineItem[]>;
}>;

export type PluginCoreErrorReason = 'capability_missing' | 'limit_exceeded' | 'actor_required';

export class PluginCoreError extends Error {
  override readonly name = 'PluginCoreError';
  readonly reason: PluginCoreErrorReason;

  constructor(reason: PluginCoreErrorReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

const drizzleTableNameSymbol = Symbol.for('drizzle:Name');
const drizzleIsAliasSymbol = Symbol.for('drizzle:IsAlias');
const drizzleTableColumnsSymbol = Symbol.for('drizzle:Columns');

const D1_MAX_BOUND_PARAMETERS = 100;

export const chunkInsertRows = <TTable extends SQLiteTable>(
  table: TTable,
  rows: readonly TTable['$inferInsert'][],
): TTable['$inferInsert'][][] => {
  const columns: unknown = Reflect.get(table, drizzleTableColumnsSymbol);
  const columnCount = typeof columns === 'object' && columns !== null ? Object.keys(columns).length : 1;
  const chunkSize = Math.max(1, Math.floor(D1_MAX_BOUND_PARAMETERS / Math.max(1, columnCount)));
  const chunks: TTable['$inferInsert'][][] = [];
  for (let index = 0; index < rows.length; index += chunkSize) chunks.push(rows.slice(index, index + chunkSize));
  return chunks;
};

type PluginContextBase<TSettings, TSecretName extends string, TSchema extends Record<string, unknown>> = Readonly<{
  plugin: Readonly<{ id: string }>;
  actor?: Readonly<{ id: string; username: string }>;
  settings: TSettings;
  secrets: PluginSecrets<TSecretName>;
  log: PluginLogger;
  fetch: PluginFetch;
  db: PluginDb<TSchema>;
  core: PluginCore;
}>;

export type PluginRouteContext<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
> = PluginContextBase<TSettings, TSecretName, TSchema>;

export type PluginRoute<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
> = Readonly<{
  method: PluginRouteMethod;
  path: string;
  auth: PluginRouteAuth;
  handle: (request: Request, ctx: PluginRouteContext<TSettings, TSecretName, TSchema>) => Response | Promise<Response>;
}>;

const scheduledSlotsWithoutHour = ['everyMinute', 'hourly', 'every3Hours'] as const;

export type PluginScheduledSlot = typeof scheduledSlotsWithoutHour[number] | 'daily';

export type PluginScheduledContext<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
> =
  & PluginContextBase<TSettings, TSecretName, TSchema>
  & Readonly<{ scheduledTime: number }>;

type PluginScheduledTaskBase<TSettings, TSecretName extends string, TSchema extends Record<string, unknown>> = Readonly<
  {
    name: string;
    perActor?: boolean;
    run: (ctx: PluginScheduledContext<TSettings, TSecretName, TSchema>) => void | Promise<void>;
  }
>;

export type PluginScheduledTask<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
> =
  | (
    & PluginScheduledTaskBase<TSettings, TSecretName, TSchema>
    & Readonly<{ slot: typeof scheduledSlotsWithoutHour[number]; hour?: never }>
  )
  | (PluginScheduledTaskBase<TSettings, TSecretName, TSchema> & Readonly<{ slot: 'daily'; hour: number }>);

export const pluginInboxActivityTypes = [
  'Create',
  'Update',
  'Follow',
  'Accept',
  'Reject',
  'Undo',
  'Like',
  'EmojiReact',
  'Announce',
  'Delete',
] as const;

export type PluginInboxActivityType = typeof pluginInboxActivityTypes[number];

export type PluginInboxActivity = Readonly<Record<string, unknown>>;

export type PluginInboxContext<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
  TActivityType extends PluginInboxActivityType = PluginInboxActivityType,
> =
  & PluginContextBase<TSettings, TSecretName, TSchema>
  & Readonly<{ activityType: TActivityType; receivedAt: Date }>;

export type PluginInboxHandler<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
  TActivityType extends PluginInboxActivityType = PluginInboxActivityType,
> = Readonly<{
  name: string;
  types: readonly TActivityType[];
  observe: (
    activity: PluginInboxActivity,
    ctx: PluginInboxContext<TSettings, TSecretName, TSchema, TActivityType>,
  ) => void | Promise<void>;
}>;

export const pluginEventNames = [
  'post.created',
  'post.updated',
  'post.deleted',
  'like.localLikeCreated',
  'repost.repostCreated',
  'like.localLikeDeleted',
  'repost.repostDeleted',
  'like.receivedLikeCreated',
  'like.receivedLikeDeleted',
  'repost.receivedRepostCreated',
  'repost.receivedRepostDeleted',
  'follow.localFollowRequested',
  'follow.receivedFollowRequested',
  'follow.localFollowAccepted',
  'follow.receivedFollowAccepted',
  'follow.receivedFollowRejected',
  'follow.localFollowUndone',
  'follow.receivedFollowUndone',
] as const;

export type PluginEventName = typeof pluginEventNames[number];

type PluginEventBase = Readonly<{ id: string; occurredAt: string }>;

export type PluginPostCreatedEvent = PluginEventBase & Readonly<{ name: 'post.created'; post: PluginPost }>;

export type PluginPostUpdatedEvent = PluginEventBase & Readonly<{ name: 'post.updated'; post: PluginPost }>;

export type PluginPostDeletedEvent =
  & PluginEventBase
  & Readonly<{
    name: 'post.deleted';
    postId: string;
    actorId: string;
    visibility: PluginPostVisibility | null;
  }>;

export type PluginLikeCreatedEvent = PluginEventBase & Readonly<{ name: 'like.localLikeCreated'; post: PluginPost }>;

export type PluginRepostCreatedEvent = PluginEventBase & Readonly<{ name: 'repost.repostCreated'; post: PluginPost }>;

export type PluginLikeDeletedEvent = PluginEventBase & Readonly<{ name: 'like.localLikeDeleted'; postId: string }>;

export type PluginRepostDeletedEvent = PluginEventBase & Readonly<{ name: 'repost.repostDeleted'; postId: string }>;

export type PluginReceivedLikeCreatedEvent =
  & PluginEventBase
  & Readonly<{ name: 'like.receivedLikeCreated'; post: PluginPost; actor: PluginActor }>;

export type PluginReceivedLikeDeletedEvent =
  & PluginEventBase
  & Readonly<{ name: 'like.receivedLikeDeleted'; postId: string; actor: PluginActor }>;

export type PluginReceivedRepostCreatedEvent =
  & PluginEventBase
  & Readonly<{ name: 'repost.receivedRepostCreated'; post: PluginPost; actor: PluginActor }>;

export type PluginReceivedRepostDeletedEvent =
  & PluginEventBase
  & Readonly<{ name: 'repost.receivedRepostDeleted'; postId: string; actor: PluginActor }>;

export type PluginLocalFollowRequestedEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.localFollowRequested'; actor: PluginActor }>;

export type PluginReceivedFollowRequestedEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.receivedFollowRequested'; actor: PluginActor }>;

export type PluginLocalFollowAcceptedEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.localFollowAccepted'; actor: PluginActor }>;

export type PluginReceivedFollowAcceptedEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.receivedFollowAccepted'; actor: PluginActor }>;

export type PluginReceivedFollowRejectedEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.receivedFollowRejected'; actor: PluginActor }>;

export type PluginLocalFollowUndoneEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.localFollowUndone'; actor: PluginActor }>;

export type PluginReceivedFollowUndoneEvent =
  & PluginEventBase
  & Readonly<{ name: 'follow.receivedFollowUndone'; actor: PluginActor }>;

export type PluginEvent =
  | PluginPostCreatedEvent
  | PluginPostUpdatedEvent
  | PluginPostDeletedEvent
  | PluginLikeCreatedEvent
  | PluginRepostCreatedEvent
  | PluginLikeDeletedEvent
  | PluginRepostDeletedEvent
  | PluginReceivedLikeCreatedEvent
  | PluginReceivedLikeDeletedEvent
  | PluginReceivedRepostCreatedEvent
  | PluginReceivedRepostDeletedEvent
  | PluginLocalFollowRequestedEvent
  | PluginReceivedFollowRequestedEvent
  | PluginLocalFollowAcceptedEvent
  | PluginReceivedFollowAcceptedEvent
  | PluginReceivedFollowRejectedEvent
  | PluginLocalFollowUndoneEvent
  | PluginReceivedFollowUndoneEvent;

export type PluginEventContext<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
> = PluginContextBase<TSettings, TSecretName, TSchema>;

export type PluginEventHandler<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
  TEventName extends PluginEventName = PluginEventName,
> = Readonly<{
  name: string;
  events: readonly TEventName[];
  handle(
    event: Extract<PluginEvent, { name: TEventName }>,
    ctx: PluginEventContext<TSettings, TSecretName, TSchema>,
  ): void | Promise<void>;
}>;

export const defineEventHandler = <
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
  const TEventName extends PluginEventName = PluginEventName,
>(
  handler: PluginEventHandler<TSettings, TSecretName, TSchema, TEventName>,
): PluginEventHandler<TSettings, TSecretName, TSchema, TEventName> => handler;

export type PluginActivityPubExtensions<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
  TActivityType extends PluginInboxActivityType = PluginInboxActivityType,
> = Readonly<{
  inbox?: readonly PluginInboxHandler<TSettings, TSecretName, TSchema, TActivityType>[];
}>;

export type PluginExtensions<
  TSettings = PluginSettings,
  TSecretName extends string = string,
  TSchema extends Record<string, unknown> = PluginSchemaDeclaration,
  TEventName extends PluginEventName = PluginEventName,
  TActivityType extends PluginInboxActivityType = PluginInboxActivityType,
> = Readonly<{
  routes?: readonly PluginRoute<TSettings, TSecretName, TSchema>[];
  scheduled?: readonly PluginScheduledTask<TSettings, TSecretName, TSchema>[];
  activityPub?: PluginActivityPubExtensions<TSettings, TSecretName, TSchema, TActivityType>;
  events?: readonly PluginEventHandler<TSettings, TSecretName, TSchema, TEventName>[];
}>;

type PluginDefinitionOf<
  TDeclaration extends PluginSettingsDeclaration,
  TSecrets extends PluginSecretsDeclaration,
  TSchema extends PluginSchemaDeclaration,
  TSettings,
  TSecretName extends string,
  TEventName extends PluginEventName = PluginEventName,
  TActivityType extends PluginInboxActivityType = PluginInboxActivityType,
> = Readonly<{
  id: string;
  apiVersion: string;
  scope: PluginScope;
  settings?: TDeclaration;
  secrets?: TSecrets;
  schema?: TSchema;
  capabilities?: readonly PluginCapability[];
  migrations?: string;
  extensions: PluginExtensions<TSettings, TSecretName, TSchema, TEventName, TActivityType>;
}>;

export type PluginDefinition = PluginDefinitionOf<
  PluginSettingsDeclaration,
  PluginSecretsDeclaration,
  PluginSchemaDeclaration,
  PluginSettings,
  string
>;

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

const inboxHandlerSchema = z.strictObject({
  name: z.string().regex(PLUGIN_ID_PATTERN, 'name must be lowercase letters, digits and single hyphens between them'),
  types: z.array(z.enum(pluginInboxActivityTypes)).min(1, 'types must not be empty').refine(
    (types) => new Set(types).size === types.length,
    'types must not contain the same type more than once',
  ),
  observe: z.custom<PluginInboxHandler['observe']>(isFunction, 'observe must be a function'),
});

const eventHandlerSchema = z.strictObject({
  name: z.string().regex(PLUGIN_ID_PATTERN, 'name must be lowercase letters, digits and single hyphens between them'),
  events: z.array(z.enum(pluginEventNames)).min(1, 'events must not be empty').refine(
    (events) => new Set(events).size === events.length,
    'events must not contain the same event more than once',
  ),
  handle: z.custom<PluginEventHandler['handle']>(isFunction, 'handle must be a function'),
});

const settingsObjectSchema = z.unknown().superRefine((value, ctx) => {
  const checked = checkPluginSettingsSchema(value);
  if (checked.ok) return;
  for (const message of checked.issues) ctx.addIssue({ code: 'custom', message });
});

const secretNameSchema = z.string().regex(
  PLUGIN_SECRET_NAME_PATTERN,
  'secret name must be uppercase letters and digits, joined by single underscores',
);

const pluginSchema = z.strictObject({
  id: z.string().regex(PLUGIN_ID_PATTERN, 'id must be lowercase letters, digits and single hyphens between them'),
  apiVersion: z.string().regex(API_VERSION_RANGE_PATTERN, 'apiVersion must be a caret range such as ^0.1.0'),
  scope: z.enum(['instance', 'actor']),
  settings: z.strictObject({
    instance: settingsObjectSchema.optional(),
    actor: settingsObjectSchema.optional(),
  }).optional(),
  secrets: z.strictObject({
    instance: z.array(secretNameSchema).optional(),
    actor: z.array(secretNameSchema).optional(),
  }).optional(),
  capabilities: z.array(z.enum(pluginCapabilities)).refine(
    (capabilities) => new Set(capabilities).size === capabilities.length,
    'capabilities must not contain the same capability more than once',
  ).optional(),
  migrations: z.string().min(1, 'migrations must not be empty').optional(),
  schema: z.record(z.string(), z.unknown()).optional(),
  extensions: z.strictObject({
    routes: z.array(routeSchema).optional(),
    scheduled: z.array(scheduledTaskSchema).optional(),
    activityPub: z.strictObject({
      inbox: z.array(inboxHandlerSchema).optional(),
    }).optional(),
    events: z.array(eventHandlerSchema).optional(),
  }),
}).superRefine((plugin, ctx) => {
  if (plugin.scope !== 'actor' && plugin.settings?.actor !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['settings', 'actor'],
      message: 'actor settings can be declared only by a plugin whose scope is "actor"',
    });
  }
  if (plugin.scope !== 'actor' && plugin.secrets?.actor !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['secrets', 'actor'],
      message: 'actor secrets can be declared only by a plugin whose scope is "actor"',
    });
  }
  if (plugin.schema !== undefined && plugin.capabilities?.includes('db') !== true) {
    ctx.addIssue({
      code: 'custom',
      path: ['capabilities'],
      message: 'a plugin that declares schema must declare the "db" capability',
    });
  }
  const tablePrefix = pluginTablePrefix(plugin.id);
  for (const [key, table] of Object.entries(plugin.schema ?? {})) {
    const tableName: unknown = typeof table === 'object' && table !== null
      ? Reflect.get(table, drizzleTableNameSymbol)
      : undefined;
    const isAlias = typeof table === 'object' && table !== null && Reflect.get(table, drizzleIsAliasSymbol) === true;
    if (typeof tableName !== 'string') {
      ctx.addIssue({ code: 'custom', path: ['schema', key], message: 'schema entries must be drizzle tables' });
    } else if (isAlias) {
      ctx.addIssue({
        code: 'custom',
        path: ['schema', key],
        message: 'schema entries must be drizzle tables, not aliases',
      });
    } else if (!tableName.startsWith(tablePrefix)) {
      ctx.addIssue({
        code: 'custom',
        path: ['schema', key],
        message: `table name "${tableName}" must start with "${tablePrefix}"`,
      });
    }
  }
  const eventHandlerNames = new Set<string>();
  for (const [index, handler] of (plugin.extensions.events ?? []).entries()) {
    if (eventHandlerNames.has(handler.name)) {
      ctx.addIssue({
        code: 'custom',
        path: ['extensions', 'events', index, 'name'],
        message: `event handler name "${handler.name}" is declared more than once`,
      });
    }
    eventHandlerNames.add(handler.name);
  }
  const seen = new Set<string>();
  for (const kind of ['instance', 'actor'] as const) {
    for (const [index, name] of (plugin.secrets?.[kind] ?? []).entries()) {
      if (seen.has(name)) {
        ctx.addIssue({
          code: 'custom',
          path: ['secrets', kind, index],
          message: `secret name "${name}" is declared more than once`,
        });
      }
      seen.add(name);
    }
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

export const definePlugin = <
  TDeclaration extends PluginSettingsDeclaration = PluginSettingsDeclaration,
  const TSecrets extends PluginSecretsDeclaration = Readonly<Record<never, never>>,
  const TSchema extends PluginSchemaDeclaration = Readonly<Record<never, never>>,
  const TEventName extends PluginEventName = PluginEventName,
  const TActivityType extends PluginInboxActivityType = PluginInboxActivityType,
>(
  definition: PluginDefinitionOf<
    TDeclaration,
    TSecrets,
    TSchema,
    PluginSettingsOf<TDeclaration>,
    PluginSecretNamesOf<TSecrets>,
    TEventName,
    TActivityType
  >,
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
