import { afterEach, describe, expect, it } from 'vitest';

import { insertBlueskyAccountSwitch } from '../adaptor/d1/__tests__/blueskyAccountSwitchFixture.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1BlueskyAccountSwitchResolver } from '../adaptor/d1/blueskyAccountSwitch/blueskyAccountSwitchResolver.ts';
import {
  createD1BlueskyStoredCredentialResolver,
  createD1BlueskyStoredCredentialSavedStore,
} from '../adaptor/d1/blueskyCredential/blueskyCredentialStore.ts';
import { createD1BlueskySessionSavedStore } from '../adaptor/d1/blueskyCrosspost/blueskySessionStore.ts';
import { Instant } from '../domain/instant/instant.ts';
import { UserId } from '../domain/user/userId.ts';
import { createBlueskyCredentialRemovedStore } from '../runtime/blueskyCredential.ts';
import { DeleteBlueskyCredentialUseCase } from './deleteBlueskyCredential.ts';
import { GetBlueskyCredentialUseCase } from './getBlueskyCredential.ts';
import { ResolveBlueskyCredentialUseCase } from './resolveBlueskyCredential.ts';

const USER_ID = UserId.orThrow('00000000-0000-4000-8000-000000000001');
const NOW = Instant.orThrow(1_800_000_000_000);

const fixtures: ReturnType<typeof createSqliteD1Fixture>[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = async () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const { db, sqlite } = fixture;
  sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run(USER_ID, 'kosui');
  await createD1BlueskyStoredCredentialSavedStore(db, USER_ID).save({
    identifier: 'next.bsky.social',
    did: 'did:plc:next',
    handle: 'next.bsky.social',
    appPasswordCiphertext: 'Y2lwaGVy',
    appPasswordIv: 'aXY=',
    keyVersion: 1,
    chatPermitted: true,
    verifiedAt: NOW,
    updatedAt: NOW,
  });
  await createD1BlueskySessionSavedStore(db, USER_ID).save({
    did: 'did:plc:next',
    handle: 'next.bsky.social',
    pdsUrl: 'https://pds.example',
    accessJwt: 'access',
    refreshJwt: 'refresh',
    updatedAt: NOW,
  });
  const useCase = DeleteBlueskyCredentialUseCase.create({
    removedStore: createBlueskyCredentialRemovedStore(db, USER_ID),
    getCredential: GetBlueskyCredentialUseCase.create({
      resolveCredential: ResolveBlueskyCredentialUseCase.create({
        storedResolver: createD1BlueskyStoredCredentialResolver(db, USER_ID),
        cipherFor: undefined,
        onDecryptFailed: () => undefined,
      }),
      registrable: true,
    }),
    accountSwitchResolver: createD1BlueskyAccountSwitchResolver(db, USER_ID),
  });
  const rows = () => ({
    credentials: sqlite.prepare('SELECT * FROM bluesky_credentials').all(),
    sessions: sqlite.prepare('SELECT * FROM bluesky_sessions').all(),
  });
  return { useCase, rows, sqlite };
};

describe('DeleteBlueskyCredentialUseCase', () => {
  it('保存済みの資格情報とセッションを消し、資格情報なしの状態を返す', async () => {
    const t = await setup();

    const result = await t.useCase.run();

    expect(result).toMatchObject({ ok: true, val: { source: 'none', did: null } });
    expect(t.rows()).toEqual({ credentials: [], sessions: [] });
  });

  it('切り替え中は BlueskyAccountSwitchInProgress にし、何も変えない', async () => {
    const t = await setup();
    insertBlueskyAccountSwitch(t.sqlite, USER_ID);
    const before = t.rows();

    const result = await t.useCase.run();

    expect(result).toMatchObject({ ok: false, err: { type: 'BlueskyAccountSwitchInProgress' } });
    expect(t.rows()).toEqual(before);
  });
});
