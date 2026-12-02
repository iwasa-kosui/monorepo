import { createD1ActorResolverByUserId } from '../adaptor/d1/actor/actorResolverByUserId.ts';
import type { IoriD1Db } from '../adaptor/d1/client.ts';
import { createD1PluginActorSettingChangedStore } from '../adaptor/d1/pluginActorSetting/pluginActorSettingChangedStore.ts';
import {
  createD1PluginActorSettingResolver,
  createD1PluginActorSettingsResolverByActorId,
} from '../adaptor/d1/pluginActorSetting/pluginActorSettingResolver.ts';
import { createD1PluginInstallationChangedStore } from '../adaptor/d1/pluginInstallation/pluginInstallationChangedStore.ts';
import {
  createD1PluginInstallationResolver,
  createD1PluginInstallationsResolver,
} from '../adaptor/d1/pluginInstallation/pluginInstallationResolver.ts';
import { createD1UserResolver } from '../adaptor/d1/user/userResolver.ts';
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
