import { Hono } from 'hono';
import z from 'zod/v4';

import { Scope } from '../../domain/oauth/scope.ts';
import type { ChangePluginActorSettingUseCase } from '../../useCase/changePluginActorSetting.ts';
import type { ActorPluginState, ListActorPluginsUseCase } from '../../useCase/listActorPlugins.ts';
import { actorNotFound, handleInternalError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriPluginsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  listActorPluginsUseCase: ListActorPluginsUseCase;
  changePluginActorSettingUseCase: ChangePluginActorSettingUseCase;
}>;

export type IoriPluginsResponse = Readonly<{ plugins: readonly ActorPluginState[] }>;
export type IoriPluginActorSettingResponse = ActorPluginState;

const read = Scope.orThrow('read');
const write = Scope.orThrow('write');
const invalidToken = { error: 'The access token is invalid' } as const;
const pluginNotFound = { error: 'Plugin not found' } as const;

const putBodySchema = z.object({ enabled: z.boolean() });

export const createWorkerIoriPluginsRouter = ({
  authn,
  listActorPluginsUseCase,
  changePluginActorSettingUseCase,
}: WorkerIoriPluginsRouterDeps): Hono<MastodonAuthEnv> =>
  new Hono<MastodonAuthEnv>()
    .onError(handleInternalError)
    .get('/iori/v1/plugins', authn.requireUser(read), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const listed = await listActorPluginsUseCase.run({ userId });
      if (!listed.ok) return c.json(actorNotFound, 422);
      return c.json({ plugins: listed.val } satisfies IoriPluginsResponse);
    })
    .put('/iori/v1/plugins/:pluginId/actor-setting', authn.requireUser(write), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const body = putBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json({ error: 'Validation failed: enabled' }, 422);
      const changed = await changePluginActorSettingUseCase.run({
        userId,
        pluginId: c.req.param('pluginId'),
        enabled: body.data.enabled,
      });
      if (changed.ok) return c.json(changed.val satisfies IoriPluginActorSettingResponse);
      return changed.err.type === 'PluginNotFoundError' ? c.json(pluginNotFound, 404) : c.json(actorNotFound, 422);
    });
