import { env } from 'cloudflare:test';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createImportBlueskyCredentialFromEnvTask } from '../src/scheduled/blueskyCredentialImportTasks.ts';
import type { IoriWorkerEnv } from '../src/workerEnv.ts';

const adminId = crypto.randomUUID();
const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));

const sessionBody = {
  did: 'did:plc:admin',
  handle: 'admin.bsky.social',
  accessJwt: 'new-access',
  refreshJwt: 'new-refresh',
  didDoc: {
    service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://pds.example' }],
  },
};

const resetTables = () =>
  env.DB.batch([
    env.DB.prepare('DELETE FROM bluesky_credentials'),
    env.DB.prepare('DELETE FROM bluesky_sessions'),
    env.DB.prepare('DELETE FROM bluesky_login_failures'),
  ]);

beforeEach(async () => {
  await resetTables();
  await env.DB.prepare('INSERT OR IGNORE INTO users(userId,username,role) VALUES (?,?,?)').bind(
    adminId,
    'bluesky-import-admin',
    'admin',
  ).run();
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterAll(async () => {
  await resetTables();
  await env.DB.prepare('DELETE FROM users WHERE userId = ?').bind(adminId).run();
});

const run = (fetchStub: typeof fetch) =>
  createImportBlueskyCredentialFromEnvTask({ fetch: fetchStub }).run({
    env: {
      DB: env.DB,
      BLUESKY_IDENTIFIER: 'admin.bsky.social',
      BLUESKY_APP_PASSWORD: 'abcd-efgh-ijkl-mnop',
      BLUESKY_CREDENTIAL_KEY: KEY,
    } as unknown as IoriWorkerEnv,
    scheduledTime: new Date(),
    waitUntil: () => undefined,
  });

const credentialRows = () =>
  env.DB.prepare('SELECT userId, did, appPasswordCiphertext FROM bluesky_credentials').all<{
    userId: string;
    did: string;
    appPasswordCiphertext: string;
  }>();

describe('環境変数の Bluesky の資格情報の取り込み', () => {
  it('管理者の行が無ければ、暗号化した資格情報を D1 に追加する', async () => {
    const fetchStub = vi.fn(async (input: string | URL | Request) =>
      String(input).endsWith('createSession')
        ? Response.json(sessionBody)
        : Response.json({ convos: [] })
    ) as unknown as typeof fetch;

    await run(fetchStub);

    const { results } = await credentialRows();
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ userId: adminId, did: 'did:plc:admin' });
    expect(results[0]!.appPasswordCiphertext).not.toContain('abcd');
  });

  it('管理者の行が既にあれば、ログインせず、行を上書きしない', async () => {
    await env.DB.prepare(
      'INSERT INTO bluesky_credentials(userId,identifier,did,handle,appPasswordCiphertext,appPasswordIv,keyVersion,chatPermitted,verifiedAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).bind(adminId, 'old.bsky.social', 'did:plc:old', 'old.bsky.social', 'Y2lwaGVy', 'aXY=', 1, 1, 1, 1).run();
    const fetchStub = vi.fn() as unknown as typeof fetch;

    await run(fetchStub);

    expect(fetchStub).not.toHaveBeenCalled();
    const { results } = await credentialRows();
    expect(results).toEqual([{ userId: adminId, did: 'did:plc:old', appPasswordCiphertext: 'Y2lwaGVy' }]);
  });
});
