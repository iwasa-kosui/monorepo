import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMastodonSeed } from '../adaptor/d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { UserId } from '../domain/user/userId.ts';
import { type BlueskyRuntimeConfig, createBlueskyAccounts, resolveBlueskyRuntimeConfig } from './blueskyCredential.ts';

const VALID_KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('resolveBlueskyRuntimeConfig の鍵の警告', () => {
  it.each([
    ['base64 として不正な鍵', '%%%not base64%%%'],
    ['32 バイトに満たない鍵', btoa(String.fromCharCode(...new Uint8Array(31).fill(7)))],
    ['32 バイトを超える鍵', btoa(String.fromCharCode(...new Uint8Array(33).fill(7)))],
  ])('%s では、鍵の値を含めずに warn を 1 回出す', (_label, key) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const config = resolveBlueskyRuntimeConfig({ BLUESKY_CREDENTIAL_KEY: key });

    expect(config?.credentialKey).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ event: 'bluesky_credential_key_invalid' }));
    expect(String(warn.mock.calls[0]?.[0])).not.toContain(key);
  });

  it.each([
    ['未設定', undefined],
    ['空文字', ''],
    ['空白だけ', '  \n'],
    ['有効な鍵', VALID_KEY],
  ])('%s では warn を出さない', (_label, key) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveBlueskyRuntimeConfig({ BLUESKY_CREDENTIAL_KEY: key });

    expect(warn).not.toHaveBeenCalled();
  });
});

describe('resolveBlueskyRuntimeConfig', () => {
  it('環境変数に識別子とアプリパスワードがあっても、有効な鍵が無ければ設定を返さない', () => {
    const env = { BLUESKY_IDENTIFIER: 'iori.example.com', BLUESKY_APP_PASSWORD: 'app-pass' };

    expect(resolveBlueskyRuntimeConfig({ ...env, BLUESKY_CREDENTIAL_KEY: undefined })).toBeUndefined();
    expect(resolveBlueskyRuntimeConfig({ ...env, BLUESKY_CREDENTIAL_KEY: VALID_KEY })).toEqual({
      credentialKey: VALID_KEY,
    });
  });
});

describe('createBlueskyAccounts', () => {
  const setup = (config: BlueskyRuntimeConfig) => {
    const fixture = createSqliteD1Fixture();
    const seed = createMastodonSeed(fixture);
    const owner = UserId.orThrow(seed.addLocalActor('kosui', undefined, 'admin').userId);
    const alice = UserId.orThrow(seed.addLocalActor('alice').userId);
    const bob = UserId.orThrow(seed.addLocalActor('bob').userId);
    const link = (userId: UserId, did: string) =>
      fixture.sqlite.prepare(
        'INSERT INTO bluesky_credentials(userId,identifier,did,handle,appPasswordCiphertext,appPasswordIv,keyVersion,chatPermitted,verifiedAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',
      ).run(userId, `${did}.example`, did, `${did}.example`, 'ciphertext', 'iv', 1, 1, 1, 1);
    return { accounts: createBlueskyAccounts(config, fixture.db), seed, owner, alice, bob, link };
  };

  it('鍵はだれの設定にも入る', async () => {
    const t = setup({ credentialKey: VALID_KEY });

    expect(await t.accounts.configFor(t.owner)).toEqual({ userId: t.owner, credentialKey: VALID_KEY });
    expect(await t.accounts.configFor(t.alice)).toEqual({ userId: t.alice, credentialKey: VALID_KEY });
  });

  it('管理者も、保存済みの資格情報があるときだけつながっている', async () => {
    const t = setup({ credentialKey: VALID_KEY });
    t.link(t.alice, 'did:plc:alice');

    expect(await t.accounts.isLinked(t.owner)).toBe(false);
    expect(await t.accounts.isLinked(t.alice)).toBe(true);
    expect(await t.accounts.isLinked(t.bob)).toBe(false);
  });

  it('linkedConfigs には、資格情報を保存したユーザーだけが入り、資格情報を保存していない管理者は入らない', async () => {
    const t = setup({ credentialKey: VALID_KEY });
    t.link(t.alice, 'did:plc:alice');

    expect(await t.accounts.linkedConfigs()).toEqual([{ userId: t.alice, credentialKey: VALID_KEY }]);
  });

  it('linkedConfigs には、資格情報を保存した管理者も入る', async () => {
    const t = setup({ credentialKey: VALID_KEY });
    t.link(t.owner, 'did:plc:owner');
    t.link(t.alice, 'did:plc:alice');

    const configs = await t.accounts.linkedConfigs();

    expect([...configs].sort((a, b) => a.userId.localeCompare(b.userId))).toEqual(
      [
        { userId: t.owner, credentialKey: VALID_KEY },
        { userId: t.alice, credentialKey: VALID_KEY },
      ].sort((a, b) => a.userId.localeCompare(b.userId)),
    );
  });
});
