import {
  checkPluginDeclaration,
  type IoriPlugin,
  type PluginEventHandler,
  type PluginInboxActivityType,
  type PluginInboxHandler,
  type PluginScheduledSlot,
  type PluginScheduledTask,
  satisfiesApiVersion,
} from '@iwasa-kosui/iori-plugin-api';

export type PluginRejection = Readonly<{
  pluginId: string;
  reasons: readonly string[];
}>;

export type PluginRegistry = Readonly<{
  plugins: ReadonlyMap<string, IoriPlugin>;
  rejections: readonly PluginRejection[];
}>;

const routePathSegment = /^[A-Za-z0-9._~-]+$/;

const routePathReason = (path: string): string | undefined => {
  if (!path.startsWith('/')) return `route path "${path}" must start with "/"`;
  if (path === '/') return undefined;
  const invalid = path.slice(1).split('/').some((segment) =>
    !routePathSegment.test(segment) || segment === '.' || segment === '..'
  );
  return invalid
    ? `route path "${path}" must consist of non-empty segments of letters, digits and "._~-" without "." or ".."`
    : undefined;
};

const declarationReasons = (plugin: IoriPlugin, rejectedForDuplicateId: boolean): readonly string[] => {
  const reasons: string[] = [];
  if (rejectedForDuplicateId) reasons.push(`id "${plugin.id}" is already used by an earlier plugin`);
  if (!satisfiesApiVersion(plugin.apiVersion)) {
    reasons.push(`apiVersion "${plugin.apiVersion}" does not accept the plugin API version of this iori`);
  }
  const seen = new Set<string>();
  for (const route of plugin.extensions.routes ?? []) {
    const pathReason = routePathReason(route.path);
    if (pathReason !== undefined) reasons.push(pathReason);
    const key = `${route.method} ${route.path}`;
    if (seen.has(key)) reasons.push(`route ${key} is declared more than once`);
    seen.add(key);
    if (plugin.scope === 'instance' && route.auth === 'actor') {
      reasons.push(`route ${key} uses auth "actor" but the plugin scope is "instance"`);
    }
  }
  const taskNames = new Set<string>();
  for (const task of plugin.extensions.scheduled ?? []) {
    if (taskNames.has(task.name)) reasons.push(`scheduled task "${task.name}" is declared more than once`);
    taskNames.add(task.name);
    if (task.perActor === true && plugin.scope !== 'actor') {
      reasons.push(`scheduled task "${task.name}" uses perActor but the plugin scope is "${plugin.scope}"`);
    }
  }
  const inboxHandlerNames = new Set<string>();
  for (const handler of plugin.extensions.activityPub?.inbox ?? []) {
    if (inboxHandlerNames.has(handler.name)) reasons.push(`inbox handler "${handler.name}" is declared more than once`);
    inboxHandlerNames.add(handler.name);
  }
  return reasons;
};

const idOf = (input: unknown): string =>
  typeof input === 'object' && input !== null && typeof Reflect.get(input, 'id') === 'string'
    ? String(Reflect.get(input, 'id'))
    : '(unknown)';

const build = (plugins: readonly unknown[]): PluginRegistry => {
  const accepted = new Map<string, IoriPlugin>();
  const rejections: PluginRejection[] = [];
  for (const candidate of plugins) {
    const checked = checkPluginDeclaration(candidate);
    if (!checked.ok) {
      rejections.push({ pluginId: idOf(candidate), reasons: checked.issues });
      continue;
    }
    const plugin = candidate as IoriPlugin;
    const reasons = declarationReasons(plugin, accepted.has(plugin.id));
    if (reasons.length > 0) {
      rejections.push({ pluginId: plugin.id, reasons });
      continue;
    }
    accepted.set(plugin.id, plugin);
  }
  return { plugins: accepted, rejections };
};

const actorScoped = (registry: PluginRegistry): readonly IoriPlugin[] =>
  [...registry.plugins.values()].filter((plugin) => plugin.scope === 'actor');

export type RegisteredScheduledTask = Readonly<{ plugin: IoriPlugin; task: PluginScheduledTask }>;

const scheduledTasksOf = (registry: PluginRegistry, slot: PluginScheduledSlot): readonly RegisteredScheduledTask[] =>
  [...registry.plugins.values()].flatMap((plugin) =>
    (plugin.extensions.scheduled ?? []).filter((task) => task.slot === slot).map((task) => ({ plugin, task }))
  );

export type RegisteredInboxHandler = Readonly<{ plugin: IoriPlugin; handler: PluginInboxHandler }>;

const inboxHandlersOf = (
  registry: PluginRegistry,
  activityType: PluginInboxActivityType,
): readonly RegisteredInboxHandler[] =>
  [...registry.plugins.values()].flatMap((plugin) =>
    (plugin.extensions.activityPub?.inbox ?? []).filter((handler) => handler.types.includes(activityType)).map((
      handler,
    ) => ({ plugin, handler }))
  );

export type RegisteredEventHandler = Readonly<{ plugin: IoriPlugin; handler: PluginEventHandler }>;

const eventHandlersOf = (registry: PluginRegistry): readonly RegisteredEventHandler[] =>
  [...registry.plugins.values()].flatMap((plugin) =>
    (plugin.extensions.events ?? []).map((handler) => ({ plugin, handler }))
  );

export const PluginRegistry = {
  build,
  empty: { plugins: new Map(), rejections: [] } satisfies PluginRegistry,
  actorScoped,
  scheduledTasksOf,
  inboxHandlersOf,
  eventHandlersOf,
} as const;
