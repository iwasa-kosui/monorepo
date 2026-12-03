import { definePlugin } from '@iwasa-kosui/iori-plugin-api';
import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { createAesGcmCipherFactory } from '../adaptor/crypto/aesGcmCipher.ts';
import { ActorId } from '../domain/actor/actorId.ts';
import { blueskyCredentialAad } from '../domain/blueskyCredential/blueskyCredential.ts';
import {
  PLUGIN_ACTOR_SECRET_KEY_VERSION,
  pluginActorSecretAad,
  type PluginActorSettingEncryptedValues,
  type PluginActorSettingEncryptedValuesResolver,
} from '../domain/pluginActorSetting/pluginActorSetting.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { type PluginActorSecretCipherFor, PluginSealedValues } from './pluginSealedValues.ts';

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const factory = createAesGcmCipherFactory({ key: KEY, aadOf: (aad) => aad })!;
const cipherFor: PluginActorSecretCipherFor = (key) => factory(pluginActorSecretAad(key));

const plugin = definePlugin({
  id: 'sample-plugin',
  apiVersion: '^0.1.0',
  scope: 'actor',
  secrets: { instance: ['API_KEY'], actor: ['USER_TOKEN'] },
  extensions: {},
});

const alice = ActorId.generate();
const bob = ActorId.generate();

const sealFor = async (pluginId: string, actorId: string, name: string, value: string) => ({
  ...(await cipherFor({ pluginId, actorId, name }).encrypt(value)),
  keyVersion: PLUGIN_ACTOR_SECRET_KEY_VERSION,
});

const resolverOf = (stored: PluginActorSettingEncryptedValues) => {
  const resolve = vi.fn(async () => RA.ok(stored));
  return { resolver: { resolve } as PluginActorSettingEncryptedValuesResolver, resolve };
};

const secretsOf = (
  stored: PluginActorSettingEncryptedValues,
  options: Readonly<{ env?: Record<string, unknown>; cipher?: PluginActorSecretCipherFor | undefined }> = {},
) => {
  const { resolver, resolve } = resolverOf(stored);
  const onDecryptFailed = vi.fn();
  const secretsFor = PluginSealedValues.createSecretsFor({
    env: (options.env ?? {}) as IoriWorkerEnv,
    encryptedValuesResolver: resolver,
    resolveCipherFor: () => ('cipher' in options ? options.cipher : cipherFor),
    onDecryptFailed,
  });
  return { secretsFor, resolve, onDecryptFailed };
};

describe('ctx.secrets の組み立て', () => {
  it('アクターの秘密値は、get が呼ばれるまで読まず、複数回呼んでも 1 回だけ読む', async () => {
    const stored = { USER_TOKEN: await sealFor('sample-plugin', alice, 'USER_TOKEN', 'v1') };
    const { secretsFor, resolve } = secretsOf(stored, { env: { PLUGIN_SAMPLE_PLUGIN__API_KEY: 'k' } });
    const secrets = secretsFor(plugin, alice);

    expect(resolve).not.toHaveBeenCalled();
    expect(await secrets.get('API_KEY')).toBe('k');
    expect(resolve).not.toHaveBeenCalled();
    expect(await secrets.get('USER_TOKEN')).toBe('v1');
    expect(await secrets.get('USER_TOKEN')).toBe('v1');
    expect(resolve).toHaveBeenCalledOnce();
  });

  it('アクターを特定できない ctx では、アクターの秘密値を読まず undefined を返す', async () => {
    const stored = { USER_TOKEN: await sealFor('sample-plugin', alice, 'USER_TOKEN', 'v1') };
    const { secretsFor, resolve } = secretsOf(stored);

    expect(await secretsFor(plugin, undefined).get('USER_TOKEN')).toBeUndefined();
    expect(resolve).not.toHaveBeenCalled();
  });

  it('宣言していない名前は、環境変数にあっても、保存済みでも undefined を返す', async () => {
    const stored = { OTHER: await sealFor('sample-plugin', alice, 'OTHER', 'v1') };
    const { secretsFor } = secretsOf(stored, { env: { PLUGIN_SAMPLE_PLUGIN__OTHER: 'x' } });
    const secrets = secretsFor(plugin, alice) as { get: (name: string) => Promise<string | undefined> };

    expect(await secrets.get('OTHER')).toBeUndefined();
  });

  it('別のアクターと別のプラグインの AAD で暗号化した値は復号できず、undefined を返して失敗を知らせる', async () => {
    const stored = {
      USER_TOKEN: await sealFor('sample-plugin', bob, 'USER_TOKEN', 'bobs-value'),
    };
    const { secretsFor, onDecryptFailed } = secretsOf(stored);
    const otherPlugin = { USER_TOKEN: await sealFor('other-plugin', alice, 'USER_TOKEN', 'other-value') };
    const swapped = secretsOf(otherPlugin);
    const otherName = { USER_TOKEN: await sealFor('sample-plugin', alice, 'OTHER_NAME', 'name-value') };
    const renamed = secretsOf(otherName);

    expect(await secretsFor(plugin, alice).get('USER_TOKEN')).toBeUndefined();
    expect(await swapped.secretsFor(plugin, alice).get('USER_TOKEN')).toBeUndefined();
    expect(await renamed.secretsFor(plugin, alice).get('USER_TOKEN')).toBeUndefined();
    expect(onDecryptFailed).toHaveBeenCalledWith({ pluginId: 'sample-plugin', actorId: alice, name: 'USER_TOKEN' });
    expect(swapped.onDecryptFailed).toHaveBeenCalledOnce();
  });

  it('Bluesky の資格情報の AAD で暗号化した値は、プラグインの AAD では復号できず、undefined を返して失敗を知らせる', async () => {
    const blueskyCipher = factory(blueskyCredentialAad('did:plc:alice'));
    const stored = {
      USER_TOKEN: {
        ...(await blueskyCipher.encrypt('bluesky-app-password')),
        keyVersion: PLUGIN_ACTOR_SECRET_KEY_VERSION,
      },
    };
    const { secretsFor, onDecryptFailed } = secretsOf(stored);

    expect(await secretsFor(plugin, alice).get('USER_TOKEN')).toBeUndefined();
    expect(onDecryptFailed).toHaveBeenCalledOnce();
  });

  it('同じ名前を何度 get しても、復号は 1 回だけで、復号に失敗した通知も 1 回だけにする', async () => {
    const valid = secretsOf({ USER_TOKEN: await sealFor('sample-plugin', alice, 'USER_TOKEN', 'v1') });
    const broken = secretsOf({ USER_TOKEN: await sealFor('sample-plugin', bob, 'USER_TOKEN', 'v1') });
    const decrypt = vi.fn(async () => 'v1');
    const counting = secretsOf({ USER_TOKEN: await sealFor('sample-plugin', alice, 'USER_TOKEN', 'v1') }, {
      cipher: () => ({ encrypt: vi.fn(), decrypt }),
    });
    const validSecrets = valid.secretsFor(plugin, alice);
    const brokenSecrets = broken.secretsFor(plugin, alice);
    const countingSecrets = counting.secretsFor(plugin, alice);

    const results = await Promise.all([
      validSecrets.get('USER_TOKEN'),
      validSecrets.get('USER_TOKEN'),
      brokenSecrets.get('USER_TOKEN'),
      brokenSecrets.get('USER_TOKEN'),
      countingSecrets.get('USER_TOKEN'),
      countingSecrets.get('USER_TOKEN'),
    ]);

    expect(results).toEqual(['v1', 'v1', undefined, undefined, 'v1', 'v1']);
    expect(broken.onDecryptFailed).toHaveBeenCalledOnce();
    expect(decrypt).toHaveBeenCalledOnce();
  });

  it('秘密値の鍵は、アクターの秘密値を読むときまで調べない', async () => {
    const stored = { USER_TOKEN: await sealFor('sample-plugin', alice, 'USER_TOKEN', 'v1') };
    const { resolver } = resolverOf(stored);
    const resolveCipherFor = vi.fn(() => cipherFor);
    const secretsFor = PluginSealedValues.createSecretsFor({
      env: { PLUGIN_SAMPLE_PLUGIN__API_KEY: 'k' } as unknown as IoriWorkerEnv,
      encryptedValuesResolver: resolver,
      resolveCipherFor,
      onDecryptFailed: vi.fn(),
    });
    const secrets = secretsFor(plugin, alice);

    expect(await secrets.get('API_KEY')).toBe('k');
    expect(await secretsFor(plugin, undefined).get('USER_TOKEN')).toBeUndefined();
    expect(resolveCipherFor).not.toHaveBeenCalled();
    expect(await secrets.get('USER_TOKEN')).toBe('v1');
    expect(resolveCipherFor).toHaveBeenCalled();
  });

  it('鍵が無いときは、アクターの秘密値を読まず undefined を返し、インスタンスの秘密値は読める', async () => {
    const stored = { USER_TOKEN: await sealFor('sample-plugin', alice, 'USER_TOKEN', 'v1') };
    const { secretsFor, resolve } = secretsOf(stored, {
      cipher: undefined,
      env: { PLUGIN_SAMPLE_PLUGIN__API_KEY: 'k' },
    });
    const secrets = secretsFor(plugin, alice);

    expect(await secrets.get('USER_TOKEN')).toBeUndefined();
    expect(await secrets.get('API_KEY')).toBe('k');
    expect(resolve).not.toHaveBeenCalled();
  });

  it('インスタンスの秘密値は、空文字と文字列ではない値を未設定として扱う', async () => {
    const { secretsFor } = secretsOf({}, { env: { PLUGIN_SAMPLE_PLUGIN__API_KEY: '' } });
    const numeric = secretsOf({}, { env: { PLUGIN_SAMPLE_PLUGIN__API_KEY: 1 } });

    expect(await secretsFor(plugin, undefined).get('API_KEY')).toBeUndefined();
    expect(await numeric.secretsFor(plugin, undefined).get('API_KEY')).toBeUndefined();
  });
});
