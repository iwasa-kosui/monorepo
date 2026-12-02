import type { PluginCapability } from '@iwasa-kosui/iori-plugin-api';
import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import type {
  PluginActorSettingsResolverByActorId,
  PluginActorSettingValuesResolverByActorId,
} from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationsResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { UserNotFoundError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { PluginSealedValues } from '../plugin/pluginSealedValues.ts';
import { PluginSettings } from '../plugin/pluginSettings.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ userId: UserId }>;

export type ActorPluginState = Readonly<{ id: string; enabled: boolean }>;

export type ActorPluginListItem =
  & ActorPluginState
  & Readonly<{
    hasActorSettings: boolean;
    actorSettingsValid: boolean;
    hasInstanceSecrets: boolean;
    hasActorSecrets: boolean;
    capabilities: readonly PluginCapability[];
  }>;

export type ListActorPluginsUseCase = UseCase<Input, readonly ActorPluginListItem[], UserNotFoundError>;

type Deps = Readonly<{
  pluginRegistry: PluginRegistry;
  actorResolverByUserId: ActorResolverByUserId;
  pluginActorSettingsResolverByActorId: PluginActorSettingsResolverByActorId;
  pluginInstallationsResolver: PluginInstallationsResolver;
  pluginActorSettingValuesResolverByActorId: PluginActorSettingValuesResolverByActorId;
}>;

const create = ({
  pluginRegistry,
  actorResolverByUserId,
  pluginActorSettingsResolverByActorId,
  pluginInstallationsResolver,
  pluginActorSettingValuesResolverByActorId,
}: Deps): ListActorPluginsUseCase => {
  const run = async ({ userId }: Input) => {
    const actor = (await actorResolverByUserId.resolve(userId)).val;
    if (actor === undefined) return RA.err(UserNotFoundError.create({ userId }));
    const settings = (await pluginActorSettingsResolverByActorId.resolve(actor.id)).val;
    const storedSettings = (await pluginActorSettingValuesResolverByActorId.resolve(actor.id)).val;
    const settingsById = new Map(storedSettings.map(({ pluginId, settings }) => [pluginId as string, settings]));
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
        .map((plugin): ActorPluginListItem => ({
          id: plugin.id,
          enabled: enabledIds.has(plugin.id),
          hasActorSettings: PluginSettings.isDeclared(plugin, 'actor'),
          actorSettingsValid: PluginSettings.parse(plugin, 'actor', settingsById.get(plugin.id) ?? {}).ok,
          hasInstanceSecrets: PluginSealedValues.hasDeclared(plugin, 'instance'),
          hasActorSecrets: PluginSealedValues.hasDeclared(plugin, 'actor'),
          capabilities: plugin.capabilities ?? [],
        })),
    );
  };

  return { run };
};

export const ListActorPluginsUseCase = { create } as const;
