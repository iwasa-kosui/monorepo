import { RA } from '@iwasa-kosui/result';

import type { Instant } from '../domain/instant/instant.ts';
import { PluginId, PluginSettingsInvalidError } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationResolver,
  type PluginInstallationSettingsChangedStore,
  PluginNotRegisteredError,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { PluginSettings, type PluginSettingsView } from '../plugin/pluginSettings.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; pluginId: string; values: unknown }>;

type Err = NotInstanceAdminError | PluginNotRegisteredError | PluginSettingsInvalidError;

export type ChangePluginInstallationSettingsUseCase = UseCase<Input, PluginSettingsView, Err>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginInstallationSettingsChangedStore: PluginInstallationSettingsChangedStore;
  now: () => Instant;
}>;

const create = ({
  isInstanceAdmin,
  pluginRegistry,
  pluginInstallationResolver,
  pluginInstallationSettingsChangedStore,
  now,
}: Deps): ChangePluginInstallationSettingsUseCase => {
  const run = async ({ actorUserId, pluginId, values }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined || !PluginSettings.isDeclared(plugin, 'instance')) {
      return RA.err(PluginNotRegisteredError.create(pluginId));
    }
    const parsed = PluginSettings.parse(plugin, 'instance', values);
    if (!parsed.ok) return RA.err(PluginSettingsInvalidError.create(plugin.id, parsed.issues));

    const id = PluginId.orThrow(plugin.id);
    const current = (await pluginInstallationResolver.resolve(id)).val;
    await pluginInstallationSettingsChangedStore.store(
      PluginInstallation.changeSettings(
        { pluginId: id, enabled: PluginInstallation.isEnabled(current), settings: parsed.values },
        now(),
      ),
    );
    const view = PluginSettings.viewOf(plugin, 'instance', parsed.values);
    return view === undefined ? RA.err(PluginNotRegisteredError.create(pluginId)) : RA.ok(view);
  };

  return { run };
};

export const ChangePluginInstallationSettingsUseCase = { create } as const;
