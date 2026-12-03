import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import type { Instant } from '../domain/instant/instant.ts';
import {
  PluginActorSetting,
  type PluginActorSettingChangedStore,
  type PluginActorSettingResolver,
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
import type { ActorPluginState } from './listActorPlugins.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ userId: UserId; pluginId: string; enabled: boolean }>;

type Err = UserNotFoundError | PluginNotFoundError;

export type ChangePluginActorSettingUseCase = UseCase<Input, ActorPluginState, Err>;

type Deps = Readonly<{
  pluginRegistry: PluginRegistry;
  actorResolverByUserId: ActorResolverByUserId;
  pluginActorSettingResolver: PluginActorSettingResolver;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginActorSettingChangedStore: PluginActorSettingChangedStore;
  now: () => Instant;
}>;

const create = ({
  pluginRegistry,
  actorResolverByUserId,
  pluginActorSettingResolver,
  pluginInstallationResolver,
  pluginActorSettingChangedStore,
  now,
}: Deps): ChangePluginActorSettingUseCase => {
  const run = async ({ userId, pluginId, enabled }: Input) => {
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined || plugin.scope !== 'actor') return RA.err(PluginNotFoundError.create(pluginId));
    const registeredId = PluginId.orThrow(plugin.id);
    const installation = (await pluginInstallationResolver.resolve(registeredId)).val;
    if (!PluginInstallation.isEnabled(installation)) return RA.err(PluginNotFoundError.create(pluginId));
    const actor = (await actorResolverByUserId.resolve(userId)).val;
    if (actor === undefined) return RA.err(UserNotFoundError.create({ userId }));

    const key = { pluginId: registeredId, actorId: actor.id };
    const current = (await pluginActorSettingResolver.resolve(key)).val;
    if (PluginActorSetting.isEnabled(current) !== enabled) {
      await pluginActorSettingChangedStore.store(PluginActorSetting.change({ ...key, enabled }, now()));
    }
    return RA.ok({ id: plugin.id, enabled } satisfies ActorPluginState);
  };

  return { run };
};

export const ChangePluginActorSettingUseCase = { create } as const;
