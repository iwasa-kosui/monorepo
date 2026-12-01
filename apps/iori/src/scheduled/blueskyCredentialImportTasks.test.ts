import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { importBlueskyCredentialFromEnvTask } from './blueskyCredentialImportTasks.ts';
import { type ScheduledTaskContext } from './scheduledTasks.ts';

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const ADMIN_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';
const ENV = {
  BLUESKY_IDENTIFIER: 'admin.bsky.social',
  BLUESKY_APP_PASSWORD: 'abcd-efgh-ijkl-mnop',
  BLUESKY_CREDENTIAL_KEY: KEY,
};

const sessionBody = {
  did: 'did:plc:admin',
  handle: 'admin.bsky.social',
  accessJwt: 'new-access',
  refreshJwt: 'new-refresh',
  didDoc: {
    service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://pds.example' }],
  },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fixtures: ReturnType<typeof createSqliteD1Fixture>[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
  vi.restoreAllMocks();
});

const setup = (options: { admin?: boolean } = {}) => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  if (options.admin !== false) {
    fixture.sqlite.prepare('INSERT INTO users(userId,username,role) VALUES (?,?,?)').run(ADMIN_ID, 'kosui', 'admin');
  }
  fixture.sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run(OTHER_ID, 'alice');
  const link = (userId: string, did: string) =>
    fixture.sqlite.prepare(
      'INSERT INTO bluesky_credentials(userId,identifier,did,handle,appPasswordCiphertext,appPasswordIv,keyVersion,chatPermitted,verifiedAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run(userId, `${did}.example`, did, `${did}.example`, 'ciphertext', 'iv', 1, 1, 1, 1);
  const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
    String(input).endsWith('createSession') ? json(sessionBody) : json({ convos: [] })
  );
  const run = (env: Partial<IoriWorkerEnv>) => {
    const context: ScheduledTaskContext = {
      env: { DB: fixture.binding, ...env } as IoriWorkerEnv,
      scheduledTime: new Date('2026-01-01T00:00:00Z'),
      waitUntil: () => undefined,
    };
    return importBlueskyCredentialFromEnvTask.run(context);
  };
  const credentialRows = () => fixture.sqlite.prepare('SELECT userId, did, identifier FROM bluesky_credentials').all();
  return { run, link, credentialRows, fetchSpy, info, warn, sqlite: fixture.sqlite };
};

describe('importBlueskyCredentialFromEnvTask', () => {
  it('条件がそろえば、管理者の bluesky_credentials とセッションを追加し、info を 1 行出す', async () => {
    const t = setup();

    await t.run(ENV);

    expect(t.credentialRows()).toEqual([{ userId: ADMIN_ID, did: 'did:plc:admin', identifier: 'admin.bsky.social' }]);
    expect(t.sqlite.prepare('SELECT userId, accessJwt FROM bluesky_sessions').all()).toEqual([
      { userId: ADMIN_ID, accessJwt: 'new-access' },
    ]);
    expect(t.info).toHaveBeenCalledOnce();
    expect(JSON.parse(t.info.mock.calls[0]![0] as string)).toEqual({
      event: 'bluesky_credential_imported_from_env',
      userId: ADMIN_ID,
    });
    expect(t.warn).not.toHaveBeenCalled();
  });

  it('管理者の行が既にあれば、上書きもログインもしない', async () => {
    const t = setup();
    t.link(ADMIN_ID, 'did:plc:existing');

    await t.run(ENV);

    expect(t.fetchSpy).not.toHaveBeenCalled();
    expect(t.sqlite.prepare('SELECT userId, did, appPasswordCiphertext FROM bluesky_credentials').all()).toEqual([
      { userId: ADMIN_ID, did: 'did:plc:existing', appPasswordCiphertext: 'ciphertext' },
    ]);
  });

  it.each([
    ['環境変数が無い', {}, true],
    ['識別子だけがある', { BLUESKY_IDENTIFIER: 'admin.bsky.social', BLUESKY_CREDENTIAL_KEY: KEY }, true],
    ['パスワードだけがある', { BLUESKY_APP_PASSWORD: 'abcd-efgh-ijkl-mnop', BLUESKY_CREDENTIAL_KEY: KEY }, true],
    ['鍵が無い', { ...ENV, BLUESKY_CREDENTIAL_KEY: undefined }, true],
    ['鍵が不正', { ...ENV, BLUESKY_CREDENTIAL_KEY: 'not-a-key' }, true],
    ['管理者がいない', ENV, false],
  ])('%s ときは、何もせず外部にも通信しない', async (_label, env, admin) => {
    const t = setup({ admin });

    await t.run(env);

    expect(t.fetchSpy).not.toHaveBeenCalled();
    expect(t.credentialRows()).toEqual([]);
    expect(t.info).not.toHaveBeenCalled();
  });

  it('その DID が別のユーザーに連携済みなら、追加せずに warn を 1 行出す', async () => {
    const t = setup();
    t.link(OTHER_ID, 'did:plc:admin');

    await t.run(ENV);

    expect(t.credentialRows()).toEqual([{
      userId: OTHER_ID,
      did: 'did:plc:admin',
      identifier: 'did:plc:admin.example',
    }]);
    expect(t.info).not.toHaveBeenCalled();
    expect(t.warn).toHaveBeenCalledOnce();
    expect(JSON.parse(t.warn.mock.calls[0]![0] as string)).toEqual({
      event: 'bluesky_credential_import_skipped',
      userId: ADMIN_ID,
      reason: 'BlueskyAccountLinkedElsewhere',
      action: expect.any(String),
    });
  });

  it('ログインに失敗したら warn を 1 行出し、次の分にはログインを繰り返さない', async () => {
    const t = setup();
    t.fetchSpy.mockImplementation(async () => json({ error: 'AuthenticationRequired' }, 401));

    await t.run(ENV);
    await t.run(ENV);

    expect(t.fetchSpy).toHaveBeenCalledOnce();
    expect(t.credentialRows()).toEqual([]);
    expect(t.warn).toHaveBeenCalledOnce();
    expect(JSON.parse(t.warn.mock.calls[0]![0] as string)).toMatchObject({
      event: 'bluesky_credential_import_skipped',
      reason: 'BlueskyLoginFailed',
      action: expect.any(String),
    });
  });

  it('取り込みに成功した後に管理者が登録を消しても、次の実行では行を作り直さない', async () => {
    const t = setup();
    await t.run(ENV);
    t.sqlite.prepare('DELETE FROM bluesky_credentials').run();
    t.sqlite.prepare('DELETE FROM bluesky_sessions').run();
    t.fetchSpy.mockClear();

    await t.run(ENV);

    expect(t.fetchSpy).not.toHaveBeenCalled();
    expect(t.credentialRows()).toEqual([]);
    expect(t.info).toHaveBeenCalledOnce();
  });

  it('登録の処理が例外で終わっても、次の分にはログインを繰り返さない', async () => {
    const t = setup();
    t.sqlite.exec(
      'CREATE TRIGGER fail_credential_insert BEFORE INSERT ON bluesky_credentials BEGIN SELECT RAISE(ABORT, \'forced failure\'); END',
    );

    await expect(t.run(ENV)).rejects.toThrow();
    const calls = t.fetchSpy.mock.calls.length;
    await t.run(ENV);

    expect(calls).toBeGreaterThan(0);
    expect(t.fetchSpy).toHaveBeenCalledTimes(calls);
    expect(t.credentialRows()).toEqual([]);
  });
});
