import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { createAesGcmCipherFactory } from '../adaptor/crypto/aesGcmCipher.ts';
import {
  BLUESKY_CREDENTIAL_KEY_VERSION,
  blueskyCredentialAad,
  type BlueskyStoredCredential,
} from '../domain/blueskyCredential/blueskyCredential.ts';
import type { Instant } from '../domain/instant/instant.ts';
import { ResolveBlueskyCredentialUseCase } from './resolveBlueskyCredential.ts';

const keyOf = (fill: number): string => btoa(String.fromCharCode(...new Uint8Array(32).fill(fill)));
const cipherFor = createAesGcmCipherFactory({ key: keyOf(1), aadOf: blueskyCredentialAad })!;

const STORED_DID = 'did:plc:stored';

const storedWith = async (appPassword: string, encryptedBy = cipherFor): Promise<BlueskyStoredCredential> => {
  const encrypted = await encryptedBy(STORED_DID).encrypt(appPassword);
  return {
    identifier: 'stored.example.com',
    did: STORED_DID,
    handle: 'stored.example.com',
    appPasswordCiphertext: encrypted.ciphertext,
    appPasswordIv: encrypted.iv,
    keyVersion: BLUESKY_CREDENTIAL_KEY_VERSION,
    chatPermitted: true,
    verifiedAt: 1_000 as Instant,
    updatedAt: 1_000 as Instant,
  };
};

const setup = (options: {
  stored?: BlueskyStoredCredential;
  cipherFor?: typeof cipherFor | undefined;
}) => {
  const resolve = vi.fn(() => RA.ok(options.stored));
  const onDecryptFailed = vi.fn();
  const useCase = ResolveBlueskyCredentialUseCase.create({
    storedResolver: { resolve },
    cipherFor: 'cipherFor' in options ? options.cipherFor : cipherFor,
    onDecryptFailed,
  });
  return { useCase, resolve, onDecryptFailed };
};

describe('ResolveBlueskyCredentialUseCase', () => {
  it('鍵があり、保存済みの行を復号できれば、それを優先する', async () => {
    const t = setup({ stored: await storedWith('stored-app-password') });

    const resolution = await t.useCase.run();

    expect(resolution.source).toBe('settings');
    expect(resolution.credentials).toEqual({ identifier: 'stored.example.com', appPassword: 'stored-app-password' });
    expect(t.onDecryptFailed).not.toHaveBeenCalled();
  });

  it('復号に失敗したら記録して、資格情報なしにする', async () => {
    const other = createAesGcmCipherFactory({ key: keyOf(2), aadOf: blueskyCredentialAad })!;
    const t = setup({ stored: await storedWith('stored-app-password', other) });

    const resolution = await t.useCase.run();

    expect(resolution).toEqual({ source: 'none', credentials: undefined });
    expect(t.onDecryptFailed).toHaveBeenCalledTimes(1);
  });

  it('行の DID を書き換えた暗号文は復号できず、資格情報なしにする', async () => {
    const stored = await storedWith('stored-app-password');
    const t = setup({ stored: { ...stored, did: 'did:plc:other' } });

    const resolution = await t.useCase.run();

    expect(resolution).toEqual({ source: 'none', credentials: undefined });
    expect(t.onDecryptFailed).toHaveBeenCalledTimes(1);
  });
});
