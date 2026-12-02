import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import type { PluginActorSettingsResolverByActorId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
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
}>;

const create = (
  { pluginRegistry, actorResolverByUserId, pluginActorSettingsResolverByActorId }: Deps,
): ListActorPluginsUseCase => {
  const run = async ({ userId }: Input) => {
    const actor = (await actorResolverByUserId.resolve(userId)).val;
    if (actor === undefined) return RA.err(UserNotFoundError.create({ userId }));
    const settings = (await pluginActorSettingsResolverByActorId.resolve(actor.id)).val;
    const enabledIds = new Set<string>(
      settings.filter((setting) => setting.enabled).map((setting) => setting.pluginId),
    );
    return RA.ok(
      PluginRegistry.actorScoped(pluginRegistry).map((plugin): ActorPluginState => ({
        id: plugin.id,
        enabled: enabledIds.has(plugin.id),
      })),
    );
  };

  return { run };
};

export const ListActorPluginsUseCase = { create } as const;
