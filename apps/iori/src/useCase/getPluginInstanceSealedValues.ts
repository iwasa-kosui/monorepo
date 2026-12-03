import { pluginInstanceSecretEnvName } from '@iwasa-kosui/iori-plugin-api';
import { RA } from '@iwasa-kosui/result';

import { PluginNotRegisteredError } from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { PluginSealedValues } from '../plugin/pluginSealedValues.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; pluginId: string }>;

export type PluginInstanceSecretsView = Readonly<{
  secrets: readonly Readonly<{ name: string; envName: string; isSet: boolean }>[];
}>;

type Err = NotInstanceAdminError | PluginNotRegisteredError;

export type GetPluginInstanceSecretsUseCase = UseCase<Input, PluginInstanceSecretsView, Err>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  isInstanceSecretSet: (pluginId: string, name: string) => boolean;
}>;

const create = ({ isInstanceAdmin, pluginRegistry, isInstanceSecretSet }: Deps): GetPluginInstanceSecretsUseCase => ({
  run: async ({ actorUserId, pluginId }) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined) return RA.err(PluginNotRegisteredError.create(pluginId));
    return RA.ok({
      secrets: PluginSealedValues.declaredNames(plugin, 'instance').map((name) => ({
        name,
        envName: pluginInstanceSecretEnvName(plugin.id, name),
        isSet: isInstanceSecretSet(plugin.id, name),
      })),
    });
  },
});

export const GetPluginInstanceSecretsUseCase = { create } as const;
