import { RA } from '@iwasa-kosui/result';

import type { Instant } from '../domain/instant/instant.ts';
import { PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationChangedStore,
  type PluginInstallationResolver,
  PluginNotRegisteredError,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { InstancePluginState } from './listPluginInstallations.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; pluginId: string; enabled: boolean }>;

type Err = NotInstanceAdminError | PluginNotRegisteredError;

export type ChangePluginInstallationUseCase = UseCase<Input, InstancePluginState, Err>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginInstallationChangedStore: PluginInstallationChangedStore;
  now: () => Instant;
}>;

const create = ({
  isInstanceAdmin,
  pluginRegistry,
  pluginInstallationResolver,
  pluginInstallationChangedStore,
  now,
}: Deps): ChangePluginInstallationUseCase => {
  const run = async ({ actorUserId, pluginId, enabled }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined) return RA.err(PluginNotRegisteredError.create(pluginId));

    const id = PluginId.orThrow(plugin.id);
    const current = (await pluginInstallationResolver.resolve(id)).val;
    if (PluginInstallation.isEnabled(current) !== enabled) {
      await pluginInstallationChangedStore.store(PluginInstallation.change({ pluginId: id, enabled }, now()));
    }
    return RA.ok({ id: plugin.id, scope: plugin.scope, enabled } satisfies InstancePluginState);
  };

  return { run };
};

export const ChangePluginInstallationUseCase = { create } as const;
