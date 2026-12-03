import { RA } from '@iwasa-kosui/result';

import { PluginId } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  type PluginInstallationSettingsValuesResolver,
  PluginNotRegisteredError,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { PluginSettings, type PluginSettingsView } from '../plugin/pluginSettings.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; pluginId: string }>;

type Err = NotInstanceAdminError | PluginNotRegisteredError;

export type GetPluginInstallationSettingsUseCase = UseCase<Input, PluginSettingsView, Err>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  pluginInstallationSettingsValuesResolver: PluginInstallationSettingsValuesResolver;
}>;

const create = (
  { isInstanceAdmin, pluginRegistry, pluginInstallationSettingsValuesResolver }: Deps,
): GetPluginInstallationSettingsUseCase => {
  const run = async ({ actorUserId, pluginId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const plugin = pluginRegistry.plugins.get(pluginId);
    if (plugin === undefined || !PluginSettings.isDeclared(plugin, 'instance')) {
      return RA.err(PluginNotRegisteredError.create(pluginId));
    }
    const stored = (await pluginInstallationSettingsValuesResolver.resolve(PluginId.orThrow(plugin.id))).val;
    const view = PluginSettings.viewOf(plugin, 'instance', stored);
    return view === undefined ? RA.err(PluginNotRegisteredError.create(pluginId)) : RA.ok(view);
  };

  return { run };
};

export const GetPluginInstallationSettingsUseCase = { create } as const;
