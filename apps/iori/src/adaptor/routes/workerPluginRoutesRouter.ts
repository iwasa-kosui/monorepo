import type {
  IoriPlugin,
  PluginLogger,
  PluginRoute,
  PluginRouteContext,
  PluginSettings as PluginSettingsOf,
} from '@iwasa-kosui/iori-plugin-api';
import { type Context, Hono, type MiddlewareHandler } from 'hono';

import type { ActorResolverByUserId } from '../../domain/actor/actor.ts';
import {
  PluginActorSetting,
  type PluginActorSettingResolver,
  type PluginActorSettingValuesResolver,
  PluginId,
  type PluginSettingsValues,
} from '../../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationResolver,
  type PluginInstallationSettingsValuesResolver,
} from '../../domain/pluginInstallation/pluginInstallation.ts';
import type { UserResolver } from '../../domain/user/user.ts';
import type { PluginContextFactory } from '../../plugin/pluginContext.ts';
import type { PluginRegistry } from '../../plugin/pluginRegistry.ts';
import type { PluginSecretsFor } from '../../plugin/pluginSealedValues.ts';
import { PluginSettings } from '../../plugin/pluginSettings.ts';
import type { IsInstanceAdmin } from '../../useCase/isInstanceAdmin.ts';
import { describeErrorForLog, handleInternalError, internalServerError } from './helper/mastodonErrors.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerPluginRoutesRouterDeps = Readonly<{
  registry: PluginRegistry;
  authn: MastodonAuthn;
  userResolver: UserResolver;
  actorResolverByUserId: ActorResolverByUserId;
  pluginActorSettingResolver: PluginActorSettingResolver;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginActorSettingValuesResolver: PluginActorSettingValuesResolver;
  pluginInstallationSettingsValuesResolver: PluginInstallationSettingsValuesResolver;
  isInstanceAdmin: IsInstanceAdmin;
  secretsFor: PluginSecretsFor;
  createContext: PluginContextFactory;
  createLogger: (pluginId: string) => PluginLogger;
}>;

const unauthorized = { error: 'Authentication required' } as const;
const forbidden = { error: 'Forbidden' } as const;
const notFound = { error: 'Not found' } as const;

export const createWorkerPluginRoutesRouter = ({
  registry,
  authn,
  userResolver,
  actorResolverByUserId,
  pluginActorSettingResolver,
  pluginInstallationResolver,
  pluginActorSettingValuesResolver,
  pluginInstallationSettingsValuesResolver,
  isInstanceAdmin,
  secretsFor,
  createContext,
  createLogger,
}: WorkerPluginRoutesRouterDeps): Hono<MastodonAuthEnv> => {
  const instanceSettingsOfRequest = new WeakMap<Request, PluginSettingsValues>();

  const installedOf = (plugin: IoriPlugin): MiddlewareHandler<MastodonAuthEnv> => async (c, next) => {
    const pluginId = PluginId.orThrow(plugin.id);
    const installation = (await pluginInstallationResolver.resolve(pluginId)).val;
    if (!PluginInstallation.isEnabled(installation)) return c.json(notFound, 404);
    if (PluginSettings.isDeclared(plugin, 'instance')) {
      const stored = (await pluginInstallationSettingsValuesResolver.resolve(pluginId)).val;
      const parsed = PluginSettings.parse(plugin, 'instance', stored);
      if (!parsed.ok) return c.json(notFound, 404);
      instanceSettingsOfRequest.set(c.req.raw, parsed.values);
    }
    await next();
  };

  const handlerOf = (plugin: IoriPlugin, route: PluginRoute) => async (c: Context<MastodonAuthEnv>) => {
    const log = createLogger(plugin.id);
    const instanceSettings = instanceSettingsOfRequest.get(c.req.raw) ?? {};
    let actor: Readonly<{ id: string; username: string }> | undefined;
    let settings: PluginSettingsOf = { instance: instanceSettings };
    let secrets = secretsFor(plugin, undefined);

    if (route.auth !== 'public') {
      const principal = getMastodonPrincipal(c);
      if (principal?.source !== 'session' || principal.userId === null) return c.json(unauthorized, 401);
      const { userId } = principal;
      if (route.auth === 'admin') {
        if (!await isInstanceAdmin(userId)) return c.json(forbidden, 403);
      } else {
        const user = (await userResolver.resolve(userId)).val;
        const resolvedActor = (await actorResolverByUserId.resolve(userId)).val;
        if (user === undefined || resolvedActor === undefined) return c.json(forbidden, 403);
        let actorSettings: PluginSettingsValues = {};
        if (plugin.scope === 'actor') {
          const key = { pluginId: PluginId.orThrow(plugin.id), actorId: resolvedActor.id };
          const setting = (await pluginActorSettingResolver.resolve(key)).val;
          if (!PluginActorSetting.isEnabled(setting)) return c.json(notFound, 404);
          if (PluginSettings.isDeclared(plugin, 'actor')) {
            const parsed = PluginSettings.parse(
              plugin,
              'actor',
              (await pluginActorSettingValuesResolver.resolve(key)).val,
            );
            if (!parsed.ok) return c.json(notFound, 404);
            actorSettings = parsed.values;
          }
        }
        actor = { id: resolvedActor.id, username: user.username };
        settings = plugin.scope === 'actor'
          ? { instance: instanceSettings, actor: actorSettings }
          : { instance: instanceSettings };
        secrets = secretsFor(plugin, plugin.scope === 'actor' ? resolvedActor.id : undefined);
      }
    }
    const context: PluginRouteContext = createContext({ plugin, actor, settings, secrets, log });

    try {
      const response = await route.handle(c.req.raw, context);
      if (!(response instanceof Response)) throw new TypeError('A plugin route must return a Response.');
      return response;
    } catch (error) {
      log.error('Plugin route failed.', {
        method: route.method,
        path: route.path,
        error: describeErrorForLog(error),
      });
      return c.json(internalServerError, 500);
    }
  };

  const router = new Hono<MastodonAuthEnv>().onError(handleInternalError);
  for (const plugin of registry.plugins.values()) {
    for (const route of plugin.extensions.routes ?? []) {
      const path = route.path === '/' ? `/plugins/${plugin.id}` : `/plugins/${plugin.id}${route.path}`;
      const installed = installedOf(plugin);
      if (route.auth === 'public') router.on(route.method, path, installed, handlerOf(plugin, route));
      else router.on(route.method, path, installed, authn.optionalAuth, handlerOf(plugin, route));
    }
  }
  return router.all('/plugins/*', (c) => c.json(notFound, 404));
};
