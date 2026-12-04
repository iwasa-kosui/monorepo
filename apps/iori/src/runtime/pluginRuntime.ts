import { RA } from '@iwasa-kosui/result';

import { checkAesGcmKey, createAesGcmCipherFactory } from '../adaptor/crypto/aesGcmCipher.ts';
import { createD1ActorResolverById } from '../adaptor/d1/actor/actorResolverById.ts';
import { createD1ActorResolverByUri } from '../adaptor/d1/actor/actorResolverByUri.ts';
import { createD1ActorResolverByUserId } from '../adaptor/d1/actor/actorResolverByUserId.ts';
import { createD1BlockResolver } from '../adaptor/d1/block/blockResolver.ts';
import type { IoriD1Db } from '../adaptor/d1/client.ts';
import { createD1FollowResolver } from '../adaptor/d1/follow/followResolver.ts';
import { createD1LocalFollowerActorIdsResolverByActorUri } from '../adaptor/d1/follow/localFollowerActorIdsResolverByActorUri.ts';
import { createD1InstanceSettingsResolver } from '../adaptor/d1/instanceSettings/instanceSettingsResolver.ts';
import { createD1PluginActorSettingChangedStore } from '../adaptor/d1/pluginActorSetting/pluginActorSettingChangedStore.ts';
import { createD1PluginActorSettingEncryptedValuesResolver } from '../adaptor/d1/pluginActorSetting/pluginActorSettingEncryptedValuesResolver.ts';
import {
  createD1PluginActorSettingSecretDeletedStore,
  createD1PluginActorSettingSecretSetStore,
} from '../adaptor/d1/pluginActorSetting/pluginActorSettingEncryptedValueStores.ts';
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
import { createD1PluginEnabledLocalActorsResolver } from '../adaptor/d1/pluginActorSetting/pluginEnabledLocalActorsResolver.ts';
import {
  createD1PluginEventCursorStore,
  createD1PluginEventSource,
} from '../adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { createD1PluginFailuresResolver } from '../adaptor/d1/pluginEventCursor/pluginFailuresResolver.ts';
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
import { createD1PluginInstallationResumedStore } from '../adaptor/d1/pluginInstallation/pluginInstallationResumedStore.ts';
import { createD1PluginInstallationSettingsChangedStore } from '../adaptor/d1/pluginInstallation/pluginInstallationSettingsChangedStore.ts';
import {
  createD1PluginInstallationSettingsValuesListResolver,
  createD1PluginInstallationSettingsValuesResolver,
} from '../adaptor/d1/pluginInstallation/pluginInstallationSettingsValuesResolver.ts';
import { createD1PluginInstallationStatesResolver } from '../adaptor/d1/pluginInstallation/pluginInstallationStatesResolver.ts';
import { createD1PostResolver } from '../adaptor/d1/post/postResolver.ts';
import { createD1PostResolverByUri } from '../adaptor/d1/post/postResolverByUri.ts';
import { createD1RemotePostRecipientsResolverByPostId } from '../adaptor/d1/post/remotePostRecipientsResolverByPostId.ts';
import { createD1UserResolver } from '../adaptor/d1/user/userResolver.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { InstanceTimeZone } from '../domain/instanceSettings/instanceSettings.ts';
import { Instant } from '../domain/instant/instant.ts';
import { pluginActorSecretAad } from '../domain/pluginActorSetting/pluginActorSetting.ts';
import { createPluginContextFactory, type PluginContextFactory } from '../plugin/pluginContext.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import {
  type PluginActorSecretCipherFor,
  type PluginActorSecretCipherSource,
  type PluginActorSecretKey,
  PluginSealedValues,
  type PluginSecretsFor,
} from '../plugin/pluginSealedValues.ts';
import { ChangePluginActorSettingUseCase } from '../useCase/changePluginActorSetting.ts';
import { ChangePluginActorSettingsUseCase } from '../useCase/changePluginActorSettings.ts';
import { ChangePluginInstallationUseCase } from '../useCase/changePluginInstallation.ts';
import { ChangePluginInstallationSettingsUseCase } from '../useCase/changePluginInstallationSettings.ts';
import { GetPluginActorSettingsUseCase } from '../useCase/getPluginActorSettings.ts';
import { GetPluginEventHandlersUseCase } from '../useCase/getPluginEventHandlers.ts';
import { GetPluginInstallationSettingsUseCase } from '../useCase/getPluginInstallationSettings.ts';
import { GetPluginInstanceSecretsUseCase } from '../useCase/getPluginInstanceSealedValues.ts';
import { IsInstanceAdmin } from '../useCase/isInstanceAdmin.ts';
import { ListActorPluginsUseCase } from '../useCase/listActorPlugins.ts';
import { ListPluginInstallationsUseCase } from '../useCase/listPluginInstallations.ts';
import {
  DeletePluginActorSecretUseCase,
  GetPluginActorSecretsUseCase,
  SetPluginActorSecretUseCase,
} from '../useCase/pluginActorSealedValues.ts';
import { ResumePluginInstallationUseCase } from '../useCase/resumePluginInstallation.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';

const createActorSecretCipherSource = (env: IoriWorkerEnv): PluginActorSecretCipherSource => {
  let resolved: Readonly<{ cipherFor: PluginActorSecretCipherFor | undefined }> | undefined;
  return () => {
    resolved ??= (() => {
      const key = checkAesGcmKey(env.BLUESKY_CREDENTIAL_KEY, () => {
        console.warn(JSON.stringify({ event: 'plugin_secret_key_invalid' }));
      });
      const factory = createAesGcmCipherFactory({ key, aadOf: (aad) => aad });
      return { cipherFor: factory === undefined ? undefined : (secretKey) => factory(pluginActorSecretAad(secretKey)) };
    })();
    return resolved.cipherFor;
  };
};

const logDecryptFailed = ({ pluginId, name }: PluginActorSecretKey): void => {
  console.warn(JSON.stringify({ event: 'plugin_actor_secret_decrypt_failed', pluginId, name }));
};

const createSecretsFor = (
  db: IoriD1Db,
  env: IoriWorkerEnv,
  resolveCipherFor: PluginActorSecretCipherSource,
): PluginSecretsFor =>
  PluginSealedValues.createSecretsFor({
    env,
    encryptedValuesResolver: createD1PluginActorSettingEncryptedValuesResolver(db),
    resolveCipherFor,
    onDecryptFailed: logDecryptFailed,
  });

export const createPluginContextFactoryOf = (env: IoriWorkerEnv): PluginContextFactory =>
  createPluginContextFactory({
    fetcher: createSafeFetcher({ origin: env.ORIGIN }),
    origin: env.ORIGIN,
    db: env.DB,
  });

export const createPluginRuntimePorts = (db: IoriD1Db, registry: PluginRegistry, env: IoriWorkerEnv) => {
  const userResolver = createD1UserResolver(db);
  const actorResolverByUserId = createD1ActorResolverByUserId(db);
  const pluginActorSettingResolver = createD1PluginActorSettingResolver(db);
  const pluginInstallationResolver = createD1PluginInstallationResolver(db);
  const pluginInstallationsResolver = createD1PluginInstallationsResolver(db);
  const pluginActorSettingValuesResolver = createD1PluginActorSettingValuesResolver(db);
  const pluginInstallationSettingsValuesResolver = createD1PluginInstallationSettingsValuesResolver(db);
  const isInstanceAdmin = IsInstanceAdmin.create({ userResolver });
  const resolveCipherFor = createActorSecretCipherSource(env);
  const actorSecretsDeps = {
    pluginRegistry: registry,
    actorResolverByUserId,
    pluginInstallationResolver,
    pluginActorSettingResolver,
    pluginActorSettingEncryptedValuesResolver: createD1PluginActorSettingEncryptedValuesResolver(db),
    resolveCipherFor,
  };
  return {
    registry,
    secretsFor: createSecretsFor(db, env, resolveCipherFor),
    createContext: createPluginContextFactoryOf(env),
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
    resumePluginInstallationUseCase: ResumePluginInstallationUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      pluginInstallationResolver,
      pluginInstallationHealthResolver: createD1PluginInstallationHealthResolver(db),
      pluginInstallationResumedStore: createD1PluginInstallationResumedStore(db),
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
    getPluginActorSecretsUseCase: GetPluginActorSecretsUseCase.create(actorSecretsDeps),
    setPluginActorSecretUseCase: SetPluginActorSecretUseCase.create({
      ...actorSecretsDeps,
      secretSetStore: createD1PluginActorSettingSecretSetStore(db),
      now: Instant.now,
    }),
    deletePluginActorSecretUseCase: DeletePluginActorSecretUseCase.create({
      ...actorSecretsDeps,
      secretDeletedStore: createD1PluginActorSettingSecretDeletedStore(db),
      now: Instant.now,
    }),
    getPluginInstanceSecretsUseCase: GetPluginInstanceSecretsUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      isInstanceSecretSet: (pluginId, name) => PluginSealedValues.instanceValueOf(env, pluginId, name) !== undefined,
    }),
    getPluginEventHandlersUseCase: GetPluginEventHandlersUseCase.create({
      isInstanceAdmin,
      pluginRegistry: registry,
      cursorStore: createD1PluginEventCursorStore(db),
      source: createD1PluginEventSource(db),
      pluginFailuresResolver: createD1PluginFailuresResolver(db),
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

export const createPluginEventEnqueuePorts = (db: IoriD1Db) => ({
  statesResolver: createD1PluginInstallationStatesResolver(db),
  cursorStore: createD1PluginEventCursorStore(db),
  source: createD1PluginEventSource(db),
});

export const createPluginInboxDeliveryPorts = (db: IoriD1Db) => ({
  statesResolver: createD1PluginInstallationStatesResolver(db),
  enabledLocalActorsResolver: createD1PluginEnabledLocalActorsResolver(db),
  actorResolverByUri: createD1ActorResolverByUri(db),
  localFollowerActorIdsResolver: createD1LocalFollowerActorIdsResolverByActorUri(db),
  blockResolver: createD1BlockResolver(db),
  postResolver: createD1PostResolver(db),
  followResolver: createD1FollowResolver(db),
  remotePostResolverByUri: createD1PostResolverByUri(db),
  actorResolverById: createD1ActorResolverById(db),
  remotePostRecipientsResolver: createD1RemotePostRecipientsResolverByPostId(db),
});

export const createPluginScheduledProcessPorts = (db: IoriD1Db, env: IoriWorkerEnv) => ({
  secretsFor: createSecretsFor(db, env, createActorSecretCipherSource(env)),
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
