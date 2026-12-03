import { type Context, Hono } from 'hono';
import z from 'zod/v4';

import { Scope } from '../../domain/oauth/scope.ts';
import { PluginSecretValue, type PluginSettingsIssue } from '../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { PluginSettingsView } from '../../plugin/pluginSettings.ts';
import type { ChangePluginActorSettingUseCase } from '../../useCase/changePluginActorSetting.ts';
import type { ChangePluginActorSettingsUseCase } from '../../useCase/changePluginActorSettings.ts';
import type { GetPluginActorSettingsUseCase } from '../../useCase/getPluginActorSettings.ts';
import type { ActorPluginListItem, ActorPluginState, ListActorPluginsUseCase } from '../../useCase/listActorPlugins.ts';
import type {
  DeletePluginActorSecretUseCase,
  GetPluginActorSecretsUseCase,
  PluginActorSecretsView,
  SetPluginActorSecretUseCase,
} from '../../useCase/pluginActorSealedValues.ts';
import type { InferUseCaseError } from '../../useCase/useCase.ts';
import { actorNotFound, handleInternalError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriPluginsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  listActorPluginsUseCase: ListActorPluginsUseCase;
  changePluginActorSettingUseCase: ChangePluginActorSettingUseCase;
  getPluginActorSettingsUseCase: GetPluginActorSettingsUseCase;
  changePluginActorSettingsUseCase: ChangePluginActorSettingsUseCase;
  getPluginActorSecretsUseCase: GetPluginActorSecretsUseCase;
  setPluginActorSecretUseCase: SetPluginActorSecretUseCase;
  deletePluginActorSecretUseCase: DeletePluginActorSecretUseCase;
}>;

export type IoriPluginsResponse = Readonly<{ plugins: readonly ActorPluginListItem[] }>;
export type IoriPluginActorSettingResponse = ActorPluginState;
export type IoriPluginActorSettingsResponse = PluginSettingsView;
export type IoriPluginActorSettingsInvalidResponse = Readonly<{ issues: readonly PluginSettingsIssue[] }>;
export type IoriPluginActorSecretsResponse = PluginActorSecretsView;

const read = Scope.orThrow('read');
const write = Scope.orThrow('write');
const invalidToken = { error: 'The access token is invalid' } as const;
const pluginNotFound = { error: 'Plugin not found' } as const;
const secretsUnavailable = { error: 'Plugin secrets are not available' } as const;

const putBodySchema = z.object({ enabled: z.boolean() });
const putSettingsBodySchema = z.object({ values: z.record(z.string(), z.unknown()) });
const putSecretBodySchema = z.object({ value: PluginSecretValue.zodType });

const secretsErrorResponse = (
  c: Context<MastodonAuthEnv>,
  err: InferUseCaseError<GetPluginActorSecretsUseCase>,
) => {
  switch (err.type) {
    case 'PluginNotFoundError':
      return c.json(pluginNotFound, 404);
    case 'PluginSecretsUnavailableError':
      return c.json(secretsUnavailable, 503);
    default:
      return c.json(actorNotFound, 422);
  }
};

export const createWorkerIoriPluginsRouter = ({
  authn,
  listActorPluginsUseCase,
  changePluginActorSettingUseCase,
  getPluginActorSettingsUseCase,
  changePluginActorSettingsUseCase,
  getPluginActorSecretsUseCase,
  setPluginActorSecretUseCase,
  deletePluginActorSecretUseCase,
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
    })
    .get('/iori/v1/plugins/:pluginId/actor-secrets', authn.requireUser(read), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const fetched = await getPluginActorSecretsUseCase.run({ userId, pluginId: c.req.param('pluginId') });
      if (fetched.ok) return c.json(fetched.val satisfies IoriPluginActorSecretsResponse);
      return secretsErrorResponse(c, fetched.err);
    })
    .put('/iori/v1/plugins/:pluginId/actor-secrets/:name', authn.requireUser(write), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const body = putSecretBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json({ error: 'Validation failed: value' }, 422);
      const changed = await setPluginActorSecretUseCase.run({
        userId,
        pluginId: c.req.param('pluginId'),
        name: c.req.param('name'),
        value: body.data.value,
      });
      if (changed.ok) return c.json(changed.val satisfies IoriPluginActorSecretsResponse);
      return secretsErrorResponse(c, changed.err);
    })
    .delete('/iori/v1/plugins/:pluginId/actor-secrets/:name', authn.requireUser(write), async (c) => {
      const userId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (userId === undefined) return c.json(invalidToken, 401);
      const deleted = await deletePluginActorSecretUseCase.run({
        userId,
        pluginId: c.req.param('pluginId'),
        name: c.req.param('name'),
      });
      if (deleted.ok) return c.json(deleted.val satisfies IoriPluginActorSecretsResponse);
      return secretsErrorResponse(c, deleted.err);
    });
