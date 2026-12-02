import { Hono } from 'hono';
import z from 'zod/v4';

import { Scope } from '../../domain/oauth/scope.ts';
import type { PluginSettingsIssue } from '../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { PluginSettingsView } from '../../plugin/pluginSettings.ts';
import type { ChangePluginActorSettingUseCase } from '../../useCase/changePluginActorSetting.ts';
import type { ChangePluginActorSettingsUseCase } from '../../useCase/changePluginActorSettings.ts';
import type { GetPluginActorSettingsUseCase } from '../../useCase/getPluginActorSettings.ts';
import type { ActorPluginListItem, ActorPluginState, ListActorPluginsUseCase } from '../../useCase/listActorPlugins.ts';
import { actorNotFound, handleInternalError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriPluginsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  listActorPluginsUseCase: ListActorPluginsUseCase;
  changePluginActorSettingUseCase: ChangePluginActorSettingUseCase;
  getPluginActorSettingsUseCase: GetPluginActorSettingsUseCase;
  changePluginActorSettingsUseCase: ChangePluginActorSettingsUseCase;
}>;

export type IoriPluginsResponse = Readonly<{ plugins: readonly ActorPluginListItem[] }>;
export type IoriPluginActorSettingResponse = ActorPluginState;
export type IoriPluginActorSettingsResponse = PluginSettingsView;
export type IoriPluginActorSettingsInvalidResponse = Readonly<{ issues: readonly PluginSettingsIssue[] }>;

const read = Scope.orThrow('read');
const write = Scope.orThrow('write');
const invalidToken = { error: 'The access token is invalid' } as const;
const pluginNotFound = { error: 'Plugin not found' } as const;

const putBodySchema = z.object({ enabled: z.boolean() });
const putSettingsBodySchema = z.object({ values: z.record(z.string(), z.unknown()) });

export const createWorkerIoriPluginsRouter = ({
  authn,
  listActorPluginsUseCase,
  changePluginActorSettingUseCase,
  getPluginActorSettingsUseCase,
  changePluginActorSettingsUseCase,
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
    })
    .get('/iori/v1/plugins/:pluginId/actor-settings', authn.requireUser(read), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const fetched = await getPluginActorSettingsUseCase.run({ userId, pluginId: c.req.param('pluginId') });
      if (fetched.ok) return c.json(fetched.val satisfies IoriPluginActorSettingsResponse);
      return fetched.err.type === 'PluginNotFoundError' ? c.json(pluginNotFound, 404) : c.json(actorNotFound, 422);
    })
    .put('/iori/v1/plugins/:pluginId/actor-settings', authn.requireUser(write), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const body = putSettingsBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json({ error: 'Validation failed: values' }, 422);
      const changed = await changePluginActorSettingsUseCase.run({
        userId,
        pluginId: c.req.param('pluginId'),
        values: body.data.values,
      });
      if (changed.ok) return c.json(changed.val satisfies IoriPluginActorSettingsResponse);
      switch (changed.err.type) {
        case 'PluginNotFoundError':
          return c.json(pluginNotFound, 404);
        case 'PluginSettingsInvalidError':
          return c.json({ issues: changed.err.detail.issues } satisfies IoriPluginActorSettingsInvalidResponse, 400);
        default:
          return c.json(actorNotFound, 422);
      }
    });
