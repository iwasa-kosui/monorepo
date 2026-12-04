import { Hono } from 'hono';
import z from 'zod/v4';

import { Scope } from '../../domain/oauth/scope.ts';
import type { PluginSettingsIssue } from '../../domain/pluginActorSetting/pluginActorSetting.ts';
import type { PluginSettingsView } from '../../plugin/pluginSettings.ts';
import type { ChangePluginInstallationUseCase } from '../../useCase/changePluginInstallation.ts';
import type { ChangePluginInstallationSettingsUseCase } from '../../useCase/changePluginInstallationSettings.ts';
import type { GetPluginEventHandlersUseCase, PluginEventHandlersView } from '../../useCase/getPluginEventHandlers.ts';
import type { GetPluginInstallationSettingsUseCase } from '../../useCase/getPluginInstallationSettings.ts';
import type {
  GetPluginInstanceSecretsUseCase,
  PluginInstanceSecretsView,
} from '../../useCase/getPluginInstanceSealedValues.ts';
import type { IsInstanceAdmin } from '../../useCase/isInstanceAdmin.ts';
import type {
  InstancePluginListItem,
  InstancePluginState,
  ListPluginInstallationsUseCase,
} from '../../useCase/listPluginInstallations.ts';
import type { ResumePluginInstallationUseCase } from '../../useCase/resumePluginInstallation.ts';
import { handleInternalError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriPluginInstallationsRouterDeps = Readonly<{
  authn: MastodonAuthn;
  isInstanceAdmin: IsInstanceAdmin;
  listPluginInstallationsUseCase: ListPluginInstallationsUseCase;
  changePluginInstallationUseCase: ChangePluginInstallationUseCase;
  resumePluginInstallationUseCase: ResumePluginInstallationUseCase;
  getPluginInstallationSettingsUseCase: GetPluginInstallationSettingsUseCase;
  changePluginInstallationSettingsUseCase: ChangePluginInstallationSettingsUseCase;
  getPluginInstanceSecretsUseCase: GetPluginInstanceSecretsUseCase;
  getPluginEventHandlersUseCase: GetPluginEventHandlersUseCase;
}>;

export type IoriAdminPluginsResponse = Readonly<{
  plugins: readonly InstancePluginListItem[];
  rejected: ReadonlyArray<Readonly<{ id: string; reasons: readonly string[] }>>;
}>;
export type IoriAdminPluginInstallationResponse = InstancePluginState;
export type IoriAdminPluginSettingsResponse = PluginSettingsView;
export type IoriAdminPluginSettingsInvalidResponse = Readonly<{ issues: readonly PluginSettingsIssue[] }>;
export type IoriAdminPluginSecretsResponse = PluginInstanceSecretsView;
export type IoriAdminPluginEventHandlersResponse = PluginEventHandlersView;

const read = Scope.orThrow('read');
const write = Scope.orThrow('write');
const invalidToken = { error: 'The access token is invalid' } as const;
const forbidden = { error: 'Forbidden' } as const;
const pluginNotFound = { error: 'Plugin not found' } as const;
const pluginNotSuspended = { error: 'Plugin is not suspended' } as const;

const putBodySchema = z.object({ enabled: z.boolean() });
const putSettingsBodySchema = z.object({ values: z.record(z.string(), z.unknown()) });

export const createWorkerIoriPluginInstallationsRouter = ({
  authn,
  isInstanceAdmin,
  listPluginInstallationsUseCase,
  changePluginInstallationUseCase,
  resumePluginInstallationUseCase,
  getPluginInstallationSettingsUseCase,
  changePluginInstallationSettingsUseCase,
  getPluginInstanceSecretsUseCase,
  getPluginEventHandlersUseCase,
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
    })
    .post('/iori/v1/admin/plugins/:pluginId/installation/resume', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isInstanceAdmin(actorUserId)) return c.json(forbidden, 403);
      const resumed = await resumePluginInstallationUseCase.run({ actorUserId, pluginId: c.req.param('pluginId') });
      if (resumed.ok) return c.json(resumed.val satisfies IoriAdminPluginInstallationResponse);
      switch (resumed.err.type) {
        case 'PluginNotRegisteredError':
          return c.json(pluginNotFound, 404);
        case 'PluginNotSuspendedError':
          return c.json(pluginNotSuspended, 409);
        default:
          return c.json(forbidden, 403);
      }
    })
    .get('/iori/v1/admin/plugins/:pluginId/settings', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const fetched = await getPluginInstallationSettingsUseCase.run({
        actorUserId,
        pluginId: c.req.param('pluginId'),
      });
      if (fetched.ok) return c.json(fetched.val satisfies IoriAdminPluginSettingsResponse);
      return fetched.err.type === 'PluginNotRegisteredError' ? c.json(pluginNotFound, 404) : c.json(forbidden, 403);
    })
    .put('/iori/v1/admin/plugins/:pluginId/settings', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isInstanceAdmin(actorUserId)) return c.json(forbidden, 403);
      const body = putSettingsBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json({ error: 'Validation failed: values' }, 422);
      const changed = await changePluginInstallationSettingsUseCase.run({
        actorUserId,
        pluginId: c.req.param('pluginId'),
        values: body.data.values,
      });
      if (changed.ok) return c.json(changed.val satisfies IoriAdminPluginSettingsResponse);
      switch (changed.err.type) {
        case 'PluginNotRegisteredError':
          return c.json(pluginNotFound, 404);
        case 'PluginSettingsInvalidError':
          return c.json({ issues: changed.err.detail.issues } satisfies IoriAdminPluginSettingsInvalidResponse, 400);
        default:
          return c.json(forbidden, 403);
      }
    })
    .get('/iori/v1/admin/plugins/:pluginId/secrets', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const fetched = await getPluginInstanceSecretsUseCase.run({ actorUserId, pluginId: c.req.param('pluginId') });
      if (fetched.ok) return c.json(fetched.val satisfies IoriAdminPluginSecretsResponse);
      return fetched.err.type === 'PluginNotRegisteredError' ? c.json(pluginNotFound, 404) : c.json(forbidden, 403);
    })
    .get('/iori/v1/admin/plugins/:pluginId/event-handlers', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const fetched = await getPluginEventHandlersUseCase.run({ actorUserId, pluginId: c.req.param('pluginId') });
      if (fetched.ok) return c.json(fetched.val satisfies IoriAdminPluginEventHandlersResponse);
      return fetched.err.type === 'PluginNotRegisteredError' ? c.json(pluginNotFound, 404) : c.json(forbidden, 403);
    });
