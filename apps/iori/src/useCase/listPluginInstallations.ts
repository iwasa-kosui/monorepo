import { RA } from '@iwasa-kosui/result';

import {
  PluginInstallation,
  type PluginInstallationsResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry, PluginRejection } from '../plugin/pluginRegistry.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId }>;

export type InstancePluginState = Readonly<{ id: string; scope: 'actor' | 'instance'; enabled: boolean }>;

export type PluginInstallationList = Readonly<{
  plugins: readonly InstancePluginState[];
  rejections: readonly PluginRejection[];
}>;

export type ListPluginInstallationsUseCase = UseCase<Input, PluginInstallationList, NotInstanceAdminError>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  pluginInstallationsResolver: PluginInstallationsResolver;
}>;

const create = (
  { isInstanceAdmin, pluginRegistry, pluginInstallationsResolver }: Deps,
): ListPluginInstallationsUseCase => {
  const run = async ({ actorUserId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const installations = (await pluginInstallationsResolver.resolve()).val;
    const byId = new Map<string, PluginInstallation>(
      installations.map((installation) => [installation.pluginId, installation]),
    );
    return RA.ok(
      {
        plugins: [...pluginRegistry.plugins.values()].map((plugin): InstancePluginState => ({
          id: plugin.id,
          scope: plugin.scope,
          enabled: PluginInstallation.isEnabled(byId.get(plugin.id)),
        })),
        rejections: pluginRegistry.rejections,
      } satisfies PluginInstallationList,
    );
  };

  return { run };
};

export const ListPluginInstallationsUseCase = { create } as const;
