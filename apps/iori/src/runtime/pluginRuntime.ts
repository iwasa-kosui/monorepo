import { RA } from '@iwasa-kosui/result';

import { createD1ActorResolverById } from '../adaptor/d1/actor/actorResolverById.ts';
import { createD1ActorResolverByUserId } from '../adaptor/d1/actor/actorResolverByUserId.ts';
import type { IoriD1Db } from '../adaptor/d1/client.ts';
import { createD1InstanceSettingsResolver } from '../adaptor/d1/instanceSettings/instanceSettingsResolver.ts';
import { createD1PluginActorSettingChangedStore } from '../adaptor/d1/pluginActorSetting/pluginActorSettingChangedStore.ts';
import {
  createD1PluginActorSettingResolver,
  createD1PluginActorSettingsResolverByActorId,
} from '../adaptor/d1/pluginActorSetting/pluginActorSettingResolver.ts';
import { createD1PluginEnabledActorsResolver } from '../adaptor/d1/pluginActorSetting/pluginEnabledActorsResolver.ts';
import { createD1PluginInstallationChangedStore } from '../adaptor/d1/pluginInstallation/pluginInstallationChangedStore.ts';
import {
  createD1PluginFailureCounter,
  createD1PluginInstallationSuspendedStore,
} from '../adaptor/d1/pluginInstallation/pluginInstallationFailureStore.ts';
import {
  createD1PluginInstallationHealthResolver,
  createD1PluginInstallationHealthsResolver,
} from '../adaptor/d1/pluginInstallation/pluginInstallationHealthResolver.ts';
import {
  createD1PluginInstallationResolver,
  createD1PluginInstallationsResolver,
} from '../adaptor/d1/pluginInstallation/pluginInstallationResolver.ts';
import { createD1PluginInstallationStatesResolver } from '../adaptor/d1/pluginInstallation/pluginInstallationStatesResolver.ts';
import { createD1UserResolver } from '../adaptor/d1/user/userResolver.ts';
import { InstanceTimeZone } from '../domain/instanceSettings/instanceSettings.ts';
import { Instant } from '../domain/instant/instant.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { ChangePluginActorSettingUseCase } from '../useCase/changePluginActorSetting.ts';
import { ChangePluginInstallationUseCase } from '../useCase/changePluginInstallation.ts';
import { IsInstanceAdmin } from '../useCase/isInstanceAdmin.ts';
import { ListActorPluginsUseCase } from '../useCase/listActorPlugins.ts';
import { ListPluginInstallationsUseCase } from '../useCase/listPluginInstallations.ts';

export const createPluginRuntimePorts = (db: IoriD1Db, registry: PluginRegistry) => {
  const userResolver = createD1UserResolver(db);
  const actorResolverByUserId = createD1ActorResolverByUserId(db);
  const pluginActorSettingResolver = createD1PluginActorSettingResolver(db);
  const pluginInstallationResolver = createD1PluginInstallationResolver(db);
  const pluginInstallationsResolver = createD1PluginInstallationsResolver(db);
  const isInstanceAdmin = IsInstanceAdmin.create({ userResolver });
  return {
    registry,
    userResolver,
    actorResolverByUserId,
    pluginActorSettingResolver,
    pluginInstallationResolver,
    isInstanceAdmin,
    listActorPluginsUseCase: ListActorPluginsUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginActorSettingsResolverByActorId: createD1PluginActorSettingsResolverByActorId(db),
      pluginInstallationsResolver,
    }),
    changePluginActorSettingUseCase: ChangePluginActorSettingUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginActorSettingResolver,
      pluginInstallationResolver,
      pluginActorSettingChangedStore: createD1PluginActorSettingChangedStore(db),
      now: Instant.now,
    }),
    listPluginInstallationsUseCase: ListPluginInstallationsUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      pluginInstallationsResolver,
      pluginInstallationHealthsResolver: createD1PluginInstallationHealthsResolver(db),
      now: Instant.now,
    }),
    changePluginInstallationUseCase: ChangePluginInstallationUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      pluginInstallationResolver,
      pluginInstallationChangedStore: createD1PluginInstallationChangedStore(db),
      now: Instant.now,
    }),
  };
};

export const createPluginScheduledEnqueuePorts = (db: IoriD1Db, defaultTimeZone?: string) => {
  const instanceSettingsResolver = createD1InstanceSettingsResolver(db);
  return {
    statesResolver: createD1PluginInstallationStatesResolver(db),
    enabledActorsResolver: createD1PluginEnabledActorsResolver(db),
    instanceTimeZoneResolver: {
      resolve: () =>
        RA.flow(
          instanceSettingsResolver.resolve(),
          RA.map((settings) => settings?.timeZone ?? InstanceTimeZone.resolveDefault(defaultTimeZone)),
        ),
    },
  };
};

export const createPluginScheduledProcessPorts = (db: IoriD1Db) => ({
  installationResolver: createD1PluginInstallationResolver(db),
  healthResolver: createD1PluginInstallationHealthResolver(db),
  actorSettingResolver: createD1PluginActorSettingResolver(db),
  actorResolverById: createD1ActorResolverById(db),
  userResolver: createD1UserResolver(db),
  failureCounter: createD1PluginFailureCounter(db),
  suspendedStore: createD1PluginInstallationSuspendedStore(db),
});
