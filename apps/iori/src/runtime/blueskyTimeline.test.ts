import { describe, expect, it } from 'vitest';

import { createAesGcmCipherFactory } from '../adaptor/crypto/aesGcmCipher.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { blueskyCredentialAad } from '../domain/blueskyCredential/blueskyCredential.ts';
import { UserId } from '../domain/user/userId.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import type { BlueskyAccountConfig } from './blueskyCredential.ts';
import { createCollectBlueskyTimelineUseCase, resolveBlueskyTimelineConfig } from './blueskyTimeline.ts';

const VALID_KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const USER_ID = UserId.orThrow('00000000-0000-4000-8000-000000000001');
const ACCOUNT: BlueskyAccountConfig = {
  userId: USER_ID,
  credentialKey: undefined,
};

const fixtureWithUser = () => {
  const fixture = createSqliteD1Fixture();
  fixture.sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run(USER_ID, 'kosui');
  return fixture;
};

const enabled = { IORI_BLUESKY_TIMELINE: 'enabled', BLUESKY_CREDENTIAL_KEY: VALID_KEY };

describe('resolveBlueskyTimelineConfig', () => {
  it('IORI_BLUESKY_TIMELINE が enabled で、有効な鍵があるときだけ設定を返す', () => {
    expect(resolveBlueskyTimelineConfig(enabled)).toEqual({ credentialKey: VALID_KEY });
    expect(resolveBlueskyTimelineConfig({ ...enabled, IORI_BLUESKY_TIMELINE: 'disabled' })).toBeUndefined();
    expect(resolveBlueskyTimelineConfig({ ...enabled, IORI_BLUESKY_TIMELINE: undefined })).toBeUndefined();
    expect(resolveBlueskyTimelineConfig({ ...enabled, BLUESKY_CREDENTIAL_KEY: 'not-a-key' })).toBeUndefined();
    expect(resolveBlueskyTimelineConfig({ IORI_BLUESKY_TIMELINE: 'enabled' })).toBeUndefined();
  });

  it('識別子とアプリパスワードの環境変数があっても、鍵が無ければ設定を返さない', () => {
    const env = { IORI_BLUESKY_TIMELINE: 'enabled', BLUESKY_IDENTIFIER: 'kosui.me', BLUESKY_APP_PASSWORD: 'app-pass' };
    expect(resolveBlueskyTimelineConfig(env)).toBeUndefined();
  });

  it('IORI_BLUESKY_CROSSPOST とは独立している', () => {
    expect(
      resolveBlueskyTimelineConfig(
        { ...enabled, IORI_BLUESKY_TIMELINE: 'disabled', IORI_BLUESKY_CROSSPOST: 'enabled' } as never,
      ),
    )
      .toBeUndefined();
    expect(resolveBlueskyTimelineConfig({ ...enabled, IORI_BLUESKY_CROSSPOST: 'disabled' } as never)).toBeDefined();
  });
});

describe('createCollectBlueskyTimelineUseCase', () => {
  it('有効なときは、保存済みセッションで getTimeline を呼び、取り込んだ投稿を D1 に残す', async () => {
    const { binding, sqlite } = fixtureWithUser();
    const now = Date.now();
    sqlite.prepare(
      'INSERT INTO bluesky_sessions(userId,did,handle,pdsUrl,accessJwt,refreshJwt,updatedAt) VALUES (?,?,?,?,?,?,?)',
    )
      .run(USER_ID, 'did:plc:me', 'kosui.me', 'https://pds.example.net', 'access', 'refresh', now);
    const requests: string[] = [];
    const fetchStub = (async (url: string | URL | Request) => {
      requests.push(String(url));
      return Response.json({
        feed: [{
          post: {
            uri: 'at://did:plc:a/app.bsky.feed.post/1',
            cid: 'cid1',
            author: { did: 'did:plc:a', handle: 'alice.bsky.social' },
            record: { $type: 'app.bsky.feed.post', text: 'hi', createdAt: new Date(now).toISOString() },
            indexedAt: new Date(now).toISOString(),
          },
        }],
      });
    }) as typeof fetch;
    const env = { ...enabled, DB: binding } as unknown as IoriWorkerEnv;

    const useCase = createCollectBlueskyTimelineUseCase(env, ACCOUNT, { fetch: fetchStub });
    const result = await useCase?.run();

    expect(result).toEqual({ ok: true, val: { pages: 1, fetched: 1, saved: 1, dropped: 0 } });
    expect(requests).toEqual(['https://pds.example.net/xrpc/app.bsky.feed.getTimeline?limit=100']);
    expect(sqlite.prepare('SELECT feedItemId FROM bluesky_timeline_items').all()).toEqual([
      { feedItemId: 'at://did:plc:a/app.bsky.feed.post/1' },
    ]);
  });
});

describe('新しい投稿がない取り込み', () => {
  it('D1 には セッション・既存の確認・リポストとブックマークの削除対象の SELECT だけを発行し、書き込みは 1 本も発行しない', async () => {
    const { binding, sqlite, queries } = fixtureWithUser();
    const now = Date.now();
    sqlite.prepare(
      'INSERT INTO bluesky_sessions(userId,did,handle,pdsUrl,accessJwt,refreshJwt,updatedAt) VALUES (?,?,?,?,?,?,?)',
    )
      .run(USER_ID, 'did:plc:me', 'kosui.me', 'https://pds.example.net', 'access', 'refresh', now);
    sqlite.prepare(
      'INSERT INTO bluesky_timeline_items(userId,feedItemId,uri,cid,authorDid,authorHandle,text,facets,postedAt,indexedAt,fetchedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    )
      .run(
        USER_ID,
        'at://did:plc:a/app.bsky.feed.post/1',
        'u',
        'cid1',
        'did:plc:a',
        'alice.bsky.social',
        'hi',
        '[]',
        now,
        now,
        now,
      );
    const fetchStub = (async () =>
      Response.json({
        feed: [{
          post: {
            uri: 'at://did:plc:a/app.bsky.feed.post/1',
            cid: 'cid1',
            author: { did: 'did:plc:a', handle: 'alice.bsky.social' },
            record: { $type: 'app.bsky.feed.post', text: 'hi', createdAt: new Date(now).toISOString() },
            indexedAt: new Date(now).toISOString(),
            viewer: { bookmarked: false },
          },
        }],
        cursor: 'next',
      })) as unknown as typeof fetch;
    const env = { ...enabled, DB: binding } as unknown as IoriWorkerEnv;
    queries.length = 0;

    const result = await createCollectBlueskyTimelineUseCase(env, ACCOUNT, { fetch: fetchStub })?.run();

    expect(result).toEqual({ ok: true, val: { pages: 1, fetched: 1, saved: 0, dropped: 0 } });
    expect(queries.map(({ sql }) => sql.trim().split(/\s+/)[0]!.toLowerCase())).toEqual([
      'select',
      'select',
      'select',
      'select',
    ]);
    expect(queries[0]!.sql).toContain('bluesky_sessions');
    expect(queries[1]!.sql).toContain('bluesky_timeline_items');
    expect(queries[2]!.sql).toContain('bluesky_reposts');
    expect(queries[3]!.sql).toContain('bluesky_bookmarks');
  });
});

describe('ログイン失敗後の待ち時間', () => {
  const failingLogin = () => {
    const requests: string[] = [];
    const fetchStub = (async (url: string | URL | Request) => {
      requests.push(String(url));
      return Response.json({ error: 'AuthenticationRequired' }, { status: 401 });
    }) as typeof fetch;
    return { requests, fetchStub };
  };

  it('cron の取り込みは、createSession が失敗したら時刻を書き、次の実行では createSession を呼ばない', async () => {
    const { binding, sqlite } = fixtureWithUser();
    const { requests, fetchStub } = failingLogin();
    const env = { ...enabled, DB: binding } as unknown as IoriWorkerEnv;
    const cipherFor = createAesGcmCipherFactory({ key: VALID_KEY, aadOf: blueskyCredentialAad })!;
    const encrypted = await cipherFor('did:plc:me').encrypt('app-pass');
    sqlite.prepare(
      'INSERT INTO bluesky_credentials(userId,identifier,did,handle,appPasswordCiphertext,appPasswordIv,keyVersion,chatPermitted,verifiedAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run(USER_ID, 'kosui.me', 'did:plc:me', 'kosui.me', encrypted.ciphertext, encrypted.iv, 1, 1, 1, 1);
    const account = { ...ACCOUNT, credentialKey: VALID_KEY };

    const first = await createCollectBlueskyTimelineUseCase(env, account, {
      fetch: fetchStub,
      holdLoginAfterFailure: true,
    })
      ?.run();
    const second = await createCollectBlueskyTimelineUseCase(env, account, {
      fetch: fetchStub,
      holdLoginAfterFailure: true,
    })
      ?.run();

    expect(first?.ok).toBe(false);
    expect(second?.ok).toBe(false);
    expect(requests).toEqual(['https://bsky.social/xrpc/com.atproto.server.createSession']);
    expect(sqlite.prepare('SELECT scope FROM bluesky_login_failures').all()).toEqual([{ scope: 'timeline' }]);
  });
});
