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
import { createD1PluginActorSettingSettingsChangedStore } from '../adaptor/d1/pluginActorSetting/pluginActorSettingSettingsChangedStore.ts';
import {
  createD1PluginActorSettingValuesResolver,
  createD1PluginActorSettingValuesResolverByActorId,
} from '../adaptor/d1/pluginActorSetting/pluginActorSettingValuesResolver.ts';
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
import { createD1PluginInstallationSettingsChangedStore } from '../adaptor/d1/pluginInstallation/pluginInstallationSettingsChangedStore.ts';
import {
  createD1PluginInstallationSettingsValuesListResolver,
  createD1PluginInstallationSettingsValuesResolver,
} from '../adaptor/d1/pluginInstallation/pluginInstallationSettingsValuesResolver.ts';
import { createD1PluginInstallationStatesResolver } from '../adaptor/d1/pluginInstallation/pluginInstallationStatesResolver.ts';
import { createD1UserResolver } from '../adaptor/d1/user/userResolver.ts';
import { InstanceTimeZone } from '../domain/instanceSettings/instanceSettings.ts';
import { Instant } from '../domain/instant/instant.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { ChangePluginActorSettingUseCase } from '../useCase/changePluginActorSetting.ts';
import { ChangePluginActorSettingsUseCase } from '../useCase/changePluginActorSettings.ts';
import { ChangePluginInstallationUseCase } from '../useCase/changePluginInstallation.ts';
import { ChangePluginInstallationSettingsUseCase } from '../useCase/changePluginInstallationSettings.ts';
import { GetPluginActorSettingsUseCase } from '../useCase/getPluginActorSettings.ts';
import { GetPluginInstallationSettingsUseCase } from '../useCase/getPluginInstallationSettings.ts';
import { IsInstanceAdmin } from '../useCase/isInstanceAdmin.ts';
import { ListActorPluginsUseCase } from '../useCase/listActorPlugins.ts';
import { ListPluginInstallationsUseCase } from '../useCase/listPluginInstallations.ts';

export const createPluginRuntimePorts = (db: IoriD1Db, registry: PluginRegistry) => {
  const userResolver = createD1UserResolver(db);
  const actorResolverByUserId = createD1ActorResolverByUserId(db);
  const pluginActorSettingResolver = createD1PluginActorSettingResolver(db);
  const pluginInstallationResolver = createD1PluginInstallationResolver(db);
  const pluginInstallationsResolver = createD1PluginInstallationsResolver(db);
  const pluginActorSettingValuesResolver = createD1PluginActorSettingValuesResolver(db);
  const pluginInstallationSettingsValuesResolver = createD1PluginInstallationSettingsValuesResolver(db);
  const isInstanceAdmin = IsInstanceAdmin.create({ userResolver });
  return {
    registry,
    userResolver,
    actorResolverByUserId,
    pluginActorSettingResolver,
    pluginInstallationResolver,
    pluginActorSettingValuesResolver,
    pluginInstallationSettingsValuesResolver,
    isInstanceAdmin,
    listActorPluginsUseCase: ListActorPluginsUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginActorSettingsResolverByActorId: createD1PluginActorSettingsResolverByActorId(db),
      pluginInstallationsResolver,
      pluginActorSettingValuesResolverByActorId: createD1PluginActorSettingValuesResolverByActorId(db),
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
      pluginInstallationSettingsValuesListResolver: createD1PluginInstallationSettingsValuesListResolver(db),
      now: Instant.now,
    }),
    changePluginInstallationUseCase: ChangePluginInstallationUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      pluginInstallationResolver,
      pluginInstallationChangedStore: createD1PluginInstallationChangedStore(db),
      now: Instant.now,
    }),
    getPluginInstallationSettingsUseCase: GetPluginInstallationSettingsUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      pluginInstallationSettingsValuesResolver,
    }),
    changePluginInstallationSettingsUseCase: ChangePluginInstallationSettingsUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      pluginInstallationResolver,
      pluginInstallationSettingsChangedStore: createD1PluginInstallationSettingsChangedStore(db),
      now: Instant.now,
    }),
    getPluginActorSettingsUseCase: GetPluginActorSettingsUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginInstallationResolver,
      pluginActorSettingValuesResolver,
    }),
    changePluginActorSettingsUseCase: ChangePluginActorSettingsUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginInstallationResolver,
      pluginActorSettingResolver,
      pluginActorSettingSettingsChangedStore: createD1PluginActorSettingSettingsChangedStore(db),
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
  installationSettingsValuesResolver: createD1PluginInstallationSettingsValuesResolver(db),
  actorSettingValuesResolver: createD1PluginActorSettingValuesResolver(db),
  actorResolverById: createD1ActorResolverById(db),
  userResolver: createD1UserResolver(db),
  failureCounter: createD1PluginFailureCounter(db),
  suspendedStore: createD1PluginInstallationSuspendedStore(db),
});
