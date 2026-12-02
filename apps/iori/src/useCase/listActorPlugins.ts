import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import type { PluginActorSettingsResolverByActorId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationsResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { UserNotFoundError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import { PluginRegistry } from '../plugin/pluginRegistry.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ userId: UserId }>;

export type ActorPluginState = Readonly<{ id: string; enabled: boolean }>;

export type ListActorPluginsUseCase = UseCase<Input, readonly ActorPluginState[], UserNotFoundError>;

type Deps = Readonly<{
  pluginRegistry: PluginRegistry;
  actorResolverByUserId: ActorResolverByUserId;
  pluginActorSettingsResolverByActorId: PluginActorSettingsResolverByActorId;
  pluginInstallationsResolver: PluginInstallationsResolver;
}>;

const create = (
  { pluginRegistry, actorResolverByUserId, pluginActorSettingsResolverByActorId, pluginInstallationsResolver }: Deps,
): ListActorPluginsUseCase => {
  const run = async ({ userId }: Input) => {
    const actor = (await actorResolverByUserId.resolve(userId)).val;
    if (actor === undefined) return RA.err(UserNotFoundError.create({ userId }));
    const settings = (await pluginActorSettingsResolverByActorId.resolve(actor.id)).val;
    const installations = (await pluginInstallationsResolver.resolve()).val;
    const installationById = new Map<string, PluginInstallation>(
      installations.map((installation) => [installation.pluginId, installation]),
    );
    const enabledIds = new Set<string>(
      settings.filter((setting) => setting.enabled).map((setting) => setting.pluginId),
    );
    return RA.ok(
      PluginRegistry.actorScoped(pluginRegistry)
        .filter((plugin) => PluginInstallation.isEnabled(installationById.get(plugin.id)))
        .map((plugin): ActorPluginState => ({
          id: plugin.id,
          enabled: enabledIds.has(plugin.id),
        })),
    );
  };

  return { run };
};

export const ListActorPluginsUseCase = { create } as const;
