import type { PluginCapability } from '@iwasa-kosui/iori-plugin-api';
import { RA } from '@iwasa-kosui/result';

import type { Instant } from '../domain/instant/instant.ts';
import {
  PluginInstallation,
  type PluginInstallationHealth,
  type PluginInstallationHealthsResolver,
  type PluginInstallationSettingsValuesListResolver,
  type PluginInstallationsResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry, PluginRejection } from '../plugin/pluginRegistry.ts';
import { PluginSealedValues } from '../plugin/pluginSealedValues.ts';
import { PluginSettings } from '../plugin/pluginSettings.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId }>;

export type InstancePluginState = Readonly<{ id: string; scope: 'actor' | 'instance'; enabled: boolean }>;

export type InstancePluginListItem =
  & InstancePluginState
  & Readonly<{
    consecutiveFailures: number;
    suspendedUntil: string | null;
    hasInstanceSettings: boolean;
    instanceSettingsValid: boolean;
    hasInstanceSecrets: boolean;
    hasActorSecrets: boolean;
    hasEventHandlers: boolean;
    capabilities: readonly PluginCapability[];
  }>;

export type PluginInstallationList = Readonly<{
  plugins: readonly InstancePluginListItem[];
  rejections: readonly PluginRejection[];
}>;

export type ListPluginInstallationsUseCase = UseCase<Input, PluginInstallationList, NotInstanceAdminError>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  pluginRegistry: PluginRegistry;
  pluginInstallationsResolver: PluginInstallationsResolver;
  pluginInstallationHealthsResolver: PluginInstallationHealthsResolver;
  pluginInstallationSettingsValuesListResolver: PluginInstallationSettingsValuesListResolver;
  now: () => Instant;
}>;

const create = ({
  isInstanceAdmin,
  pluginRegistry,
  pluginInstallationsResolver,
  pluginInstallationHealthsResolver,
  pluginInstallationSettingsValuesListResolver,
  now,
}: Deps): ListPluginInstallationsUseCase => {
  const run = async ({ actorUserId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) return RA.err(NotInstanceAdminError.create(actorUserId));
    const installations = (await pluginInstallationsResolver.resolve()).val;
    const byId = new Map<string, PluginInstallation>(
      installations.map((installation) => [installation.pluginId, installation]),
    );
    const healths = (await pluginInstallationHealthsResolver.resolve()).val;
    const healthById = new Map<string, PluginInstallationHealth>(
      healths.map((health) => [health.pluginId, health]),
    );
    const storedSettings = (await pluginInstallationSettingsValuesListResolver.resolve()).val;
    const settingsById = new Map(storedSettings.map(({ pluginId, settings }) => [pluginId as string, settings]));
    const at = now();
    return RA.ok(
      {
        plugins: [...pluginRegistry.plugins.values()].map((plugin): InstancePluginListItem => {
          const health = healthById.get(plugin.id);
          return {
            id: plugin.id,
            scope: plugin.scope,
            enabled: PluginInstallation.isEnabled(byId.get(plugin.id)),
            consecutiveFailures: health?.consecutiveFailures ?? 0,
            suspendedUntil: PluginInstallation.isSuspended(health, at) && health?.suspendedUntil !== undefined
              ? new Date(health.suspendedUntil).toISOString()
              : null,
            hasInstanceSettings: PluginSettings.isDeclared(plugin, 'instance'),
            instanceSettingsValid: PluginSettings.parse(plugin, 'instance', settingsById.get(plugin.id) ?? {}).ok,
            hasInstanceSecrets: PluginSealedValues.hasDeclared(plugin, 'instance'),
            hasActorSecrets: PluginSealedValues.hasDeclared(plugin, 'actor'),
            hasEventHandlers: (plugin.extensions.events ?? []).length > 0,
            capabilities: plugin.capabilities ?? [],
          };
        }),
        rejections: pluginRegistry.rejections,
      } satisfies PluginInstallationList,
    );
  };

  return { run };
};

export const ListPluginInstallationsUseCase = { create } as const;
