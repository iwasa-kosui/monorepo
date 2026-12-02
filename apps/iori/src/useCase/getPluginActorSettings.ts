import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import {
  type PluginActorSettingValuesResolver,
  PluginId,
  PluginNotFoundError,
} from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { UserNotFoundError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { PluginSettings, type PluginSettingsView } from '../plugin/pluginSettings.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ userId: UserId; pluginId: string }>;

type Err = UserNotFoundError | PluginNotFoundError;

export type GetPluginActorSettingsUseCase = UseCase<Input, PluginSettingsView, Err>;

type Deps = Readonly<{
  pluginRegistry: PluginRegistry;
  actorResolverByUserId: ActorResolverByUserId;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginActorSettingValuesResolver: PluginActorSettingValuesResolver;
}>;

const create = ({
  pluginRegistry,
  actorResolverByUserId,
  pluginInstallationResolver,
  pluginActorSettingValuesResolver,
}: Deps): GetPluginActorSettingsUseCase => {
  const run = async ({ userId, pluginId }: Input) => {
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined || plugin.scope !== 'actor' || !PluginSettings.isDeclared(plugin, 'actor')) {
      return RA.err(PluginNotFoundError.create(pluginId));
    }
    const registeredId = PluginId.orThrow(plugin.id);
    const installation = (await pluginInstallationResolver.resolve(registeredId)).val;
    if (!PluginInstallation.isEnabled(installation)) return RA.err(PluginNotFoundError.create(pluginId));
    const actor = (await actorResolverByUserId.resolve(userId)).val;
    if (actor === undefined) return RA.err(UserNotFoundError.create({ userId }));

    const stored = (await pluginActorSettingValuesResolver.resolve({ pluginId: registeredId, actorId: actor.id })).val;
    const view = PluginSettings.viewOf(plugin, 'actor', stored);
    return view === undefined ? RA.err(PluginNotFoundError.create(pluginId)) : RA.ok(view);
  };

  return { run };
};

export const GetPluginActorSettingsUseCase = { create } as const;
