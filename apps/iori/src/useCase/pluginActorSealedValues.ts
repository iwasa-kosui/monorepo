import { RA } from '@iwasa-kosui/result';

import type { ActorResolverByUserId } from '../domain/actor/actor.ts';
import type { Instant } from '../domain/instant/instant.ts';
import {
  PLUGIN_ACTOR_SECRET_KEY_VERSION,
  PluginActorSetting,
  PluginActorSettingEncryptedValue,
  type PluginActorSettingEncryptedValuesResolver,
  type PluginActorSettingResolver,
  type PluginActorSettingSecretDeletedStore,
  type PluginActorSettingSecretSetStore,
  PluginId,
  PluginNotFoundError,
  PluginSecretsUnavailableError,
  PluginSecretValue,
} from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PluginInstallation,
  type PluginInstallationResolver,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import { UserNotFoundError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { PluginRegistry } from '../plugin/pluginRegistry.ts';
import { type PluginActorSecretCipherSource, PluginSealedValues } from '../plugin/pluginSealedValues.ts';
import type { UseCase } from './useCase.ts';

export type PluginActorSecretsView = Readonly<{
  secrets: readonly Readonly<{ name: string; isSet: boolean }>[];
}>;

type Err = UserNotFoundError | PluginNotFoundError | PluginSecretsUnavailableError;

export type GetPluginActorSecretsUseCase = UseCase<
  Readonly<{ userId: UserId; pluginId: string }>,
  PluginActorSecretsView,
  Err
>;
export type SetPluginActorSecretUseCase = UseCase<
  Readonly<{ userId: UserId; pluginId: string; name: string; value: PluginSecretValue }>,
  PluginActorSecretsView,
  Err
>;
export type DeletePluginActorSecretUseCase = UseCase<
  Readonly<{ userId: UserId; pluginId: string; name: string }>,
  PluginActorSecretsView,
  Err
>;

type Deps = Readonly<{
  pluginRegistry: PluginRegistry;
  actorResolverByUserId: ActorResolverByUserId;
  pluginInstallationResolver: PluginInstallationResolver;
  pluginActorSettingResolver: PluginActorSettingResolver;
  pluginActorSettingEncryptedValuesResolver: PluginActorSettingEncryptedValuesResolver;
  resolveCipherFor: PluginActorSecretCipherSource;
}>;

const viewOf = (declared: readonly string[], stored: Readonly<Record<string, unknown>>): PluginActorSecretsView => ({
  secrets: declared.map((name) => ({ name, isSet: Object.hasOwn(stored, name) })),
});

const prepare = async (
  {
    pluginRegistry,
    actorResolverByUserId,
    pluginInstallationResolver,
    pluginActorSettingEncryptedValuesResolver,
    resolveCipherFor,
  }: Deps,
  input: Readonly<{ userId: UserId; pluginId: string; name?: string }>,
) => {
  const plugin = pluginRegistry.plugins.get(input.pluginId);
  if (plugin === undefined || plugin.scope !== 'actor' || !PluginSealedValues.hasDeclared(plugin, 'actor')) {
    return RA.err(PluginNotFoundError.create(input.pluginId));
  }
  const declared = PluginSealedValues.declaredNames(plugin, 'actor');
  if (input.name !== undefined && !declared.includes(input.name)) {
    return RA.err(PluginNotFoundError.create(input.pluginId));
  }
  const pluginId = PluginId.orThrow(plugin.id);
  const installation = (await pluginInstallationResolver.resolve(pluginId)).val;
  if (!PluginInstallation.isEnabled(installation)) return RA.err(PluginNotFoundError.create(input.pluginId));
  const actor = (await actorResolverByUserId.resolve(input.userId)).val;
  if (actor === undefined) return RA.err(UserNotFoundError.create({ userId: input.userId }));
  const cipherFor = resolveCipherFor();
  if (cipherFor === undefined) return RA.err(PluginSecretsUnavailableError.create());
  const key = { pluginId, actorId: actor.id };
  const stored = (await pluginActorSettingEncryptedValuesResolver.resolve(key)).val;
  return RA.ok({ key, declared, stored, cipherFor });
};

const createGet = (deps: Deps): GetPluginActorSecretsUseCase => ({
  run: async (input) => {
    const prepared = await prepare(deps, input);
    if (!prepared.ok) return RA.err(prepared.err);
    return RA.ok(viewOf(prepared.val.declared, prepared.val.stored));
  },
});

const createSet = (
  deps: Deps & Readonly<{ secretSetStore: PluginActorSettingSecretSetStore; now: () => Instant }>,
): SetPluginActorSecretUseCase => ({
  run: async (input) => {
    const prepared = await prepare(deps, input);
    if (!prepared.ok) return RA.err(prepared.err);
    const { key, declared, stored, cipherFor } = prepared.val;
    const encrypted = await cipherFor({ pluginId: key.pluginId, actorId: key.actorId, name: input.name })
      .encrypt(input.value);
    const current = (await deps.pluginActorSettingResolver.resolve(key)).val;
    await deps.secretSetStore.store(
      PluginActorSetting.setSecret(
        { ...key, enabled: PluginActorSetting.isEnabled(current), name: input.name },
        deps.now(),
      ),
      PluginActorSettingEncryptedValue.orThrow({ ...encrypted, keyVersion: PLUGIN_ACTOR_SECRET_KEY_VERSION }),
    );
    return RA.ok(viewOf(declared, { ...stored, [input.name]: true }));
  },
});

const createDelete = (
  deps: Deps & Readonly<{ secretDeletedStore: PluginActorSettingSecretDeletedStore; now: () => Instant }>,
): DeletePluginActorSecretUseCase => ({
  run: async (input) => {
    const prepared = await prepare(deps, input);
    if (!prepared.ok) return RA.err(prepared.err);
    const { key, declared, stored } = prepared.val;
    if (!Object.hasOwn(stored, input.name)) return RA.ok(viewOf(declared, stored));
    const current = (await deps.pluginActorSettingResolver.resolve(key)).val;
    await deps.secretDeletedStore.store(
      PluginActorSetting.deleteSecret(
        { ...key, enabled: PluginActorSetting.isEnabled(current), name: input.name },
        deps.now(),
      ),
    );
    const { [input.name]: _removed, ...rest } = stored;
    return RA.ok(viewOf(declared, rest));
  },
});

export const GetPluginActorSecretsUseCase = { create: createGet } as const;
export const SetPluginActorSecretUseCase = { create: createSet } as const;
export const DeletePluginActorSecretUseCase = { create: createDelete } as const;
