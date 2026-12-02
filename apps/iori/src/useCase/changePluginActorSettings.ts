import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import type { Instant } from '../domain/instant/instant.ts';
import {
  PluginActorSetting,
  type PluginActorSettingResolver,
  type PluginActorSettingSettingsChangedStore,
  PluginId,
  PluginNotFoundError,
  PluginSettingsInvalidError,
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

type Input = Readonly<{ userId: UserId; pluginId: string; values: unknown }>;

type Err = UserNotFoundError | PluginNotFoundError | PluginSettingsInvalidError;

export type ChangePluginActorSettingsUseCase = UseCase<Input, PluginSettingsView, Err>;

type Deps = Readonly<{
  pluginRegistry: PluginRegistry;
  actorResolverByUserId: ActorResolverByUserId;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginActorSettingResolver: PluginActorSettingResolver;
  pluginActorSettingSettingsChangedStore: PluginActorSettingSettingsChangedStore;
  now: () => Instant;
}>;

const create = ({
  pluginRegistry,
  actorResolverByUserId,
  pluginInstallationResolver,
  pluginActorSettingResolver,
  pluginActorSettingSettingsChangedStore,
  now,
}: Deps): ChangePluginActorSettingsUseCase => {
  const run = async ({ userId, pluginId, values }: Input) => {
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined || plugin.scope !== 'actor' || !PluginSettings.isDeclared(plugin, 'actor')) {
      return RA.err(PluginNotFoundError.create(pluginId));
    }
    const registeredId = PluginId.orThrow(plugin.id);
    const installation = (await pluginInstallationResolver.resolve(registeredId)).val;
    if (!PluginInstallation.isEnabled(installation)) return RA.err(PluginNotFoundError.create(pluginId));
    const actor = (await actorResolverByUserId.resolve(userId)).val;
    if (actor === undefined) return RA.err(UserNotFoundError.create({ userId }));
    const parsed = PluginSettings.parse(plugin, 'actor', values);
    if (!parsed.ok) return RA.err(PluginSettingsInvalidError.create(plugin.id, parsed.issues));

    const key = { pluginId: registeredId, actorId: actor.id };
    const current = (await pluginActorSettingResolver.resolve(key)).val;
    await pluginActorSettingSettingsChangedStore.store(
      PluginActorSetting.changeSettings(
        { ...key, enabled: PluginActorSetting.isEnabled(current), settings: parsed.values },
        now(),
      ),
    );
    const view = PluginSettings.viewOf(plugin, 'actor', parsed.values);
    return view === undefined ? RA.err(PluginNotFoundError.create(pluginId)) : RA.ok(view);
  };

  return { run };
};

export const ChangePluginActorSettingsUseCase = { create } as const;
