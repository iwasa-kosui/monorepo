import type { IoriPlugin, PluginLogger, PluginRoute, PluginRouteContext } from '@iwasa-kosui/iori-plugin-api';
import { type Context, Hono, type MiddlewareHandler } from 'hono';

import type { ActorResolverByUserId } from '../../domain/actor/actor.ts';
import {
  PluginActorSetting,
  type PluginActorSettingResolver,
  PluginId,
} from '../../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationResolver,
} from '../../domain/pluginInstallation/pluginInstallation.ts';
import type { UserResolver } from '../../domain/user/user.ts';
import type { PluginRegistry } from '../../plugin/pluginRegistry.ts';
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
  isInstanceAdmin: IsInstanceAdmin;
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
  isInstanceAdmin,
  createLogger,
}: WorkerPluginRoutesRouterDeps): Hono<MastodonAuthEnv> => {
  const installedOf = (plugin: IoriPlugin): MiddlewareHandler<MastodonAuthEnv> => async (c, next) => {
    const installation = (await pluginInstallationResolver.resolve(PluginId.orThrow(plugin.id))).val;
    if (!PluginInstallation.isEnabled(installation)) return c.json(notFound, 404);
    await next();
  };

  const handlerOf = (plugin: IoriPlugin, route: PluginRoute) => async (c: Context<MastodonAuthEnv>) => {
    const log = createLogger(plugin.id);
    const baseContext = { plugin: { id: plugin.id }, log } satisfies PluginRouteContext;
    let context: PluginRouteContext = baseContext;

    if (route.auth !== 'public') {
      const principal = getMastodonPrincipal(c);
      if (principal?.source !== 'session' || principal.userId === null) return c.json(unauthorized, 401);
      const { userId } = principal;
      if (route.auth === 'admin') {
        if (!await isInstanceAdmin(userId)) return c.json(forbidden, 403);
      } else {
        const user = (await userResolver.resolve(userId)).val;
        const actor = (await actorResolverByUserId.resolve(userId)).val;
        if (user === undefined || actor === undefined) return c.json(forbidden, 403);
        if (plugin.scope === 'actor') {
          const setting = (await pluginActorSettingResolver.resolve({
            pluginId: PluginId.orThrow(plugin.id),
            actorId: actor.id,
          })).val;
          if (!PluginActorSetting.isEnabled(setting)) return c.json(notFound, 404);
        }
        context = { ...baseContext, actor: { id: actor.id, username: user.username } };
      }
    }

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
