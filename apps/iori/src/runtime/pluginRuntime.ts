import { createD1ActorResolverByUserId } from '../adaptor/d1/actor/actorResolverByUserId.ts';
import type { IoriD1Db } from '../adaptor/d1/client.ts';
import { createD1PluginActorSettingChangedStore } from '../adaptor/d1/pluginActorSetting/pluginActorSettingChangedStore.ts';
import {
  createD1PluginActorSettingResolver,
  createD1PluginActorSettingsResolverByActorId,
} from '../adaptor/d1/pluginActorSetting/pluginActorSettingResolver.ts';
import { createD1UserResolver } from '../adaptor/d1/user/userResolver.ts';
import { Instant } from '../domain/instant/instant.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { ChangePluginActorSettingUseCase } from '../useCase/changePluginActorSetting.ts';
import { IsInstanceAdmin } from '../useCase/isInstanceAdmin.ts';
import { ListActorPluginsUseCase } from '../useCase/listActorPlugins.ts';

export const createPluginRuntimePorts = (db: IoriD1Db, registry: PluginRegistry) => {
  const userResolver = createD1UserResolver(db);
  const actorResolverByUserId = createD1ActorResolverByUserId(db);
  const pluginActorSettingResolver = createD1PluginActorSettingResolver(db);
  return {
    registry,
    userResolver,
    actorResolverByUserId,
    pluginActorSettingResolver,
    isInstanceAdmin: IsInstanceAdmin.create({ userResolver }),
    listActorPluginsUseCase: ListActorPluginsUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginActorSettingsResolverByActorId: createD1PluginActorSettingsResolverByActorId(db),
    }),
    changePluginActorSettingUseCase: ChangePluginActorSettingUseCase.create({
      pluginRegistry: registry,
      actorResolverByUserId,
      pluginActorSettingResolver,
      pluginActorSettingChangedStore: createD1PluginActorSettingChangedStore(db),
      now: Instant.now,
    }),
  };
};
