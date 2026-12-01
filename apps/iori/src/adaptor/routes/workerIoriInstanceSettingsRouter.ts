import { Hono } from 'hono';

import { InstanceSettings, type PublicInstanceSettings } from '../../domain/instanceSettings/instanceSettings.ts';
import { Scope } from '../../domain/oauth/scope.ts';
import type { GetInstanceSettingsUseCase } from '../../useCase/getInstanceSettings.ts';
import type { IsInstanceAdmin } from '../../useCase/isInstanceAdmin.ts';
import type { UpdateInstanceSettingsUseCase } from '../../useCase/updateInstanceSettings.ts';
import { handleInternalError, internalServerError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriInstanceSettingsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  isInstanceAdmin: IsInstanceAdmin;
  getInstanceSettingsUseCase: GetInstanceSettingsUseCase;
  updateInstanceSettingsUseCase: UpdateInstanceSettingsUseCase;
}>;

/** 管理者には bot の人格文を含むすべての設定を返し、それ以外には公開してよい設定だけを返す */
export type IoriInstanceSettingsResponse = InstanceSettings | PublicInstanceSettings;

const write = Scope.orThrow('write');
const forbidden = { error: 'Forbidden' } as const;

export const createWorkerIoriInstanceSettingsRouter = ({
  authn,
  isInstanceAdmin,
  getInstanceSettingsUseCase,
  updateInstanceSettingsUseCase,
}: WorkerIoriInstanceSettingsRouterDeps): Hono<MastodonAuthEnv> =>
  new Hono<MastodonAuthEnv>()
    .onError(handleInternalError)
    .get('/iori/v1/instance-settings', authn.optionalAuth, async (c) => {
      const settings = await getInstanceSettingsUseCase.run();
      if (!settings.ok) return c.json(internalServerError, 500);
      const isAdmin = await isInstanceAdmin(getMastodonPrincipal(c)?.userId ?? undefined);
      return c.json(
        (isAdmin ? settings.val : InstanceSettings.toPublic(settings.val)) satisfies IoriInstanceSettingsResponse,
      );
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
