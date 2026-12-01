import { Hono } from 'hono';

import { InstanceSettings } from '../../domain/instanceSettings/instanceSettings.ts';
import { Scope } from '../../domain/oauth/scope.ts';
import type { GetInstanceSettingsUseCase } from '../../useCase/getInstanceSettings.ts';
import type { UpdateInstanceSettingsUseCase } from '../../useCase/updateInstanceSettings.ts';
import { handleInternalError, internalServerError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriInstanceSettingsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  getInstanceSettingsUseCase: GetInstanceSettingsUseCase;
  updateInstanceSettingsUseCase: UpdateInstanceSettingsUseCase;
}>;

export type IoriInstanceSettingsResponse = InstanceSettings;

const write = Scope.orThrow('write');
const forbidden = { error: 'Forbidden' } as const;

export const createWorkerIoriInstanceSettingsRouter = ({
  authn,
  getInstanceSettingsUseCase,
  updateInstanceSettingsUseCase,
}: WorkerIoriInstanceSettingsRouterDeps): Hono<MastodonAuthEnv> =>
  new Hono<MastodonAuthEnv>()
    .onError(handleInternalError)
    .get('/iori/v1/instance-settings', async (c) => {
      const settings = await getInstanceSettingsUseCase.run();
      return settings.ok
        ? c.json(settings.val satisfies IoriInstanceSettingsResponse)
        : c.json(internalServerError, 500);
    })
    .put('/iori/v1/instance-settings', authn.requireUser(write), async (c) => {
      const body = InstanceSettings.parse(await readRequestBody(c));
      if (!body.ok) return c.json({ error: `Validation failed: ${body.err.message}` }, 400);
      const saved = await updateInstanceSettingsUseCase.run({
        userId: getMastodonPrincipal(c)?.userId ?? undefined,
        settings: body.val,
      });
      if (saved.ok) return c.json(saved.val satisfies IoriInstanceSettingsResponse);
      return c.json(forbidden, 403);
    });
