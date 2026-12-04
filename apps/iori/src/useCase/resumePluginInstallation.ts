import { RA } from '@iwasa-kosui/result';

import type { Instant } from '../domain/instant/instant.ts';
import { PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationHealthResolver,
  type PluginInstallationResolver,
  type PluginInstallationResumedStore,
  PluginNotRegisteredError,
  PluginNotSuspendedError,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { InstancePluginState } from './listPluginInstallations.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; pluginId: string }>;

type Err = NotInstanceAdminError | PluginNotRegisteredError | PluginNotSuspendedError;

export type ResumePluginInstallationUseCase = UseCase<Input, InstancePluginState, Err>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginInstallationHealthResolver: PluginInstallationHealthResolver;
  pluginInstallationResumedStore: PluginInstallationResumedStore;
  now: () => Instant;
}>;

const create = ({
  isInstanceAdmin,
  pluginRegistry,
  pluginInstallationResolver,
  pluginInstallationHealthResolver,
  pluginInstallationResumedStore,
  now,
}: Deps): ResumePluginInstallationUseCase => {
  const run = async ({ actorUserId, pluginId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined) return RA.err(PluginNotRegisteredError.create(pluginId));

    const id = PluginId.orThrow(plugin.id);
    const current = (await pluginInstallationResolver.resolve(id)).val;
    const suspended = PluginInstallation.asSuspended((await pluginInstallationHealthResolver.resolve(id)).val);
    if (current === undefined || suspended === undefined) return RA.err(PluginNotSuspendedError.create(plugin.id));
    const resumption = PluginInstallation.resume(current, suspended, { resumedBy: actorUserId }, now());
    if (!resumption.ok) return RA.err(resumption.err);

    const stored = (await pluginInstallationResumedStore.store(resumption.val.event)).val;
    if (!stored) return RA.err(PluginNotSuspendedError.create(plugin.id));
    return RA.ok({ id: plugin.id, scope: plugin.scope, enabled: current.enabled } satisfies InstancePluginState);
  };

  return { run };
};

export const ResumePluginInstallationUseCase = { create } as const;
