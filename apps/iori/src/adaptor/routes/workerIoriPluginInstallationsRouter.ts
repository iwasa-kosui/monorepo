import { Hono } from 'hono';
import z from 'zod/v4';

import { Scope } from '../../domain/oauth/scope.ts';
import type { ChangePluginInstallationUseCase } from '../../useCase/changePluginInstallation.ts';
import type { IsInstanceAdmin } from '../../useCase/isInstanceAdmin.ts';
import type {
  InstancePluginListItem,
  InstancePluginState,
  ListPluginInstallationsUseCase,
} from '../../useCase/listPluginInstallations.ts';
import { handleInternalError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriPluginInstallationsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  isInstanceAdmin: IsInstanceAdmin;
  listPluginInstallationsUseCase: ListPluginInstallationsUseCase;
  changePluginInstallationUseCase: ChangePluginInstallationUseCase;
}>;

export type IoriAdminPluginsResponse = Readonly<{
  plugins: readonly InstancePluginListItem[];
  rejected: ReadonlyArray<Readonly<{ id: string; reasons: readonly string[] }>>;
}>;
export type IoriAdminPluginInstallationResponse = InstancePluginState;

const read = Scope.orThrow('read');
const write = Scope.orThrow('write');
const invalidToken = { error: 'The access token is invalid' } as const;
const forbidden = { error: 'Forbidden' } as const;
const pluginNotFound = { error: 'Plugin not found' } as const;

const putBodySchema = z.object({ enabled: z.boolean() });

export const createWorkerIoriPluginInstallationsRouter = ({
  authn,
  isInstanceAdmin,
  listPluginInstallationsUseCase,
  changePluginInstallationUseCase,
}: WorkerIoriPluginInstallationsRouterDeps): Hono<MastodonAuthEnv> =>
  new Hono<MastodonAuthEnv>()
    .onError(handleInternalError)
    .get('/iori/v1/admin/plugins', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const listed = await listPluginInstallationsUseCase.run({ actorUserId });
      if (!listed.ok) return c.json(forbidden, 403);
      return c.json(
        {
          plugins: listed.val.plugins,
          rejected: listed.val.rejections.map((rejection) => ({
            id: rejection.pluginId,
            reasons: rejection.reasons,
          })),
        } satisfies IoriAdminPluginsResponse,
      );
    })
    .put('/iori/v1/admin/plugins/:pluginId/installation', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isInstanceAdmin(actorUserId)) return c.json(forbidden, 403);
      const body = putBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json({ error: 'Validation failed: enabled' }, 422);
      const changed = await changePluginInstallationUseCase.run({
        actorUserId,
        pluginId: c.req.param('pluginId'),
        enabled: body.data.enabled,
      });
      if (changed.ok) return c.json(changed.val satisfies IoriAdminPluginInstallationResponse);
      return changed.err.type === 'PluginNotRegisteredError' ? c.json(pluginNotFound, 404) : c.json(forbidden, 403);
    });
