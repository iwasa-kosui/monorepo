import { type IoriPlugin, pluginInstanceSecretEnvName, type PluginSecrets } from '@iwasa-kosui/iori-plugin-api';

import type { ActorId } from '../domain/actor/actorId.ts';
import {
  type PluginActorSettingEncryptedValues,
  type PluginActorSettingEncryptedValuesResolver,
  PluginId,
} from '../domain/pluginActorSetting/pluginActorSetting.ts';
import type { SecretCipher } from '../ports/secretCipher.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';

export type PluginSecretKind = 'instance' | 'actor';

export type PluginActorSecretKey = Readonly<{ pluginId: string; actorId: string; name: string }>;

export type PluginActorSecretCipherFor = (key: PluginActorSecretKey) => SecretCipher;

export type PluginSecretsFor = (plugin: IoriPlugin, actorId: ActorId | undefined) => PluginSecrets;

const declaredNames = (plugin: IoriPlugin, kind: PluginSecretKind): readonly string[] => plugin.secrets?.[kind] ?? [];

const hasDeclared = (plugin: IoriPlugin, kind: PluginSecretKind): boolean => declaredNames(plugin, kind).length > 0;

const instanceValueOf = (env: IoriWorkerEnv, pluginId: string, name: string): string | undefined => {
  const value = (env as unknown as Readonly<Record<string, unknown>>)[pluginInstanceSecretEnvName(pluginId, name)];
  return typeof value === 'string' && value !== '' ? value : undefined;
};

export type PluginSecretsForDeps = Readonly<{
  env: IoriWorkerEnv;
  encryptedValuesResolver: PluginActorSettingEncryptedValuesResolver;
  cipherFor: PluginActorSecretCipherFor | undefined;
  onDecryptFailed: (key: PluginActorSecretKey) => void;
}>;

const createSecretsFor = ({
  env,
  encryptedValuesResolver,
  cipherFor,
  onDecryptFailed,
}: PluginSecretsForDeps): PluginSecretsFor =>
(plugin, actorId) => {
  let stored: Promise<PluginActorSettingEncryptedValues> | undefined;
  const loadStored = (id: ActorId): Promise<PluginActorSettingEncryptedValues> =>
    stored ??= (async () =>
      (await encryptedValuesResolver.resolve({ pluginId: PluginId.orThrow(plugin.id), actorId: id }))
        .val)();

  const actorValueOf = async (name: string): Promise<string | undefined> => {
    if (actorId === undefined || cipherFor === undefined || !declaredNames(plugin, 'actor').includes(name)) {
      return undefined;
    }
    const encrypted = (await loadStored(actorId))[name];
    if (encrypted === undefined) return undefined;
    const key = { pluginId: plugin.id, actorId, name };
    const value = await cipherFor(key).decrypt({ ciphertext: encrypted.ciphertext, iv: encrypted.iv });
    if (value === undefined) onDecryptFailed(key);
    return value;
  };

  return {
    get: async (name) =>
      declaredNames(plugin, 'instance').includes(name)
        ? instanceValueOf(env, plugin.id, name)
        : actorValueOf(name),
  };
};

export const PluginSealedValues = { declaredNames, hasDeclared, instanceValueOf, createSecretsFor } as const;
