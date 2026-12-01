import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { createD1InstanceStatsResolver } from '../instance/instanceStatsResolver.ts';
import { createMastodonSeed } from './mastodonSeed.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Instant.orThrow(Date.UTC(2026, 5, 30, 12));

const fixtures: ReturnType<typeof createSqliteD1Fixture>[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const resolve = async () => {
    const stats = await createD1InstanceStatsResolver(fixture.db, () => NOW).resolve();
    if (!stats.ok) throw new Error('unreachable');
    return stats.val;
  };
  const addApplication = () => {
    const id = seed.uuid();
    fixture.sqlite.prepare(
      'INSERT INTO oauth_applications(id,clientId,clientSecretHash,name,redirectUris,scopes,createdAt) VALUES (?,?,?,?,?,?,?)',
    ).run(id, `client-${id}`, 'hash', 'app', 'https://app.example/cb', 'read', 1);
    return id;
  };
  const addAccessToken = (userId: string | null, lastUsedAt: number | null) => {
    const id = seed.uuid();
    fixture.sqlite.prepare(
      'INSERT INTO oauth_access_tokens(id,tokenHash,applicationId,userId,scopes,createdAt,lastUsedAt) VALUES (?,?,?,?,?,?,?)',
    ).run(id, `token-${id}`, addApplication(), userId, 'read', 1, lastUsedAt);
  };
  const addPasskey = (userId: string, lastUsedAt: number | null) => {
    const id = seed.uuid();
    fixture.sqlite.prepare(
      'INSERT INTO passkey_credentials(credentialId,userId,publicKey,counter,transports,deviceType,backedUp,name,createdAt,lastUsedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run(id, userId, 'key', 0, '[]', 'singleDevice', 0, 'passkey', 1, lastUsedAt);
  };
  const addRemoteActorByUri = (uri: string) => {
    const actorId = seed.uuid();
    fixture.sqlite.prepare('INSERT INTO actors(actorId,uri,inboxUrl,type) VALUES (?,?,?,?)').run(
      actorId,
      uri,
      `${uri}/inbox`,
      'remote',
    );
    fixture.sqlite.prepare('INSERT INTO remote_actors(actorId,url,username) VALUES (?,?,?)').run(actorId, uri, 'x');
  };
  return { seed, resolve, addAccessToken, addPasskey, addRemoteActorByUri };
};

describe('createD1InstanceStatsResolver', () => {
  describe('userCount', () => {
    it('ローカルアクターの数を返し、リモートアクターを含めない', async () => {
      const { seed, resolve } = setup();
      seed.addLocalActor('kosui');
      seed.addLocalActor('bot');
      seed.addRemoteActor('alice');

      expect((await resolve()).userCount).toBe(2);
    });
  });

  describe('localPostCount', () => {
    it('返信を含め、公開範囲で絞らず、削除済みの投稿を除く', async () => {
      const { seed, resolve } = setup();
      const kosui = seed.addLocalActor('kosui');
      seed.addLocalPost(kosui, NOW - 1_000);
      seed.addLocalPost(kosui, NOW - 2_000, { inReplyToUri: 'https://remote.example/notes/1' });
      seed.addLocalPost(kosui, NOW - 3_000, { visibility: 'direct' });
      seed.addLocalPost(kosui, NOW - 4_000, { deletedAt: NOW - 500 });
      const alice = seed.addRemoteActor('alice');
      seed.addRemotePost(alice, NOW - 1_000);

      expect((await resolve()).localPostCount).toBe(3);
    });
  });

  describe('activeUserCount', () => {
    it('30日前ちょうどの投稿は直近30日に入り、1ミリ秒前の投稿は入らない', async () => {
      const { seed, resolve } = setup();
      const onBoundary = seed.addLocalActor('boundary');
      const beforeBoundary = seed.addLocalActor('before');
      seed.addLocalPost(onBoundary, NOW - 30 * DAY_MS);
      seed.addLocalPost(beforeBoundary, NOW - 30 * DAY_MS - 1);

      const stats = await resolve();

      expect(stats.activeUserCountMonth).toBe(1);
      expect(stats.activeUserCountHalfYear).toBe(2);
    });

    it('180日前ちょうどの投稿は直近180日に入り、1ミリ秒前の投稿は入らない', async () => {
      const { seed, resolve } = setup();
      const onBoundary = seed.addLocalActor('boundary');
      const beforeBoundary = seed.addLocalActor('before');
      seed.addLocalPost(onBoundary, NOW - 180 * DAY_MS);
      seed.addLocalPost(beforeBoundary, NOW - 180 * DAY_MS - 1);

      expect((await resolve()).activeUserCountHalfYear).toBe(1);
    });

    it('同じ利用者が何度投稿しても1人と数え、投稿のない利用者と削除済みの投稿だけの利用者を数えない', async () => {
      const { seed, resolve } = setup();
      const poster = seed.addLocalActor('poster');
      const deletedOnly = seed.addLocalActor('deleted');
      seed.addLocalActor('silent');
      seed.addLocalPost(poster, NOW - DAY_MS);
      seed.addLocalPost(poster, NOW - 2 * DAY_MS);
      seed.addLocalPost(deletedOnly, NOW - DAY_MS, { deletedAt: NOW - 1_000 });

      const stats = await resolve();

      expect(stats.userCount).toBe(3);
      expect(stats.activeUserCountMonth).toBe(1);
    });
  });

  describe('activeUserCount のサインイン', () => {
    it('投稿せずにトークンだけ使った利用者を数える', async () => {
      const { seed, resolve, addAccessToken } = setup();
      const tokenUser = seed.addLocalActor('token');
      seed.addLocalActor('silent');
      addAccessToken(tokenUser.userId, NOW - DAY_MS);

      const stats = await resolve();

      expect([stats.activeUserCountMonth, stats.activeUserCountHalfYear]).toEqual([1, 1]);
    });

    it('投稿せずにパスキーだけ使った利用者を数える', async () => {
      const { seed, resolve, addPasskey } = setup();
      const passkeyUser = seed.addLocalActor('passkey');
      seed.addLocalActor('silent');
      addPasskey(passkeyUser.userId, NOW - DAY_MS);

      const stats = await resolve();

      expect([stats.activeUserCountMonth, stats.activeUserCountHalfYear]).toEqual([1, 1]);
    });

    it('期間より前に使ったトークンとパスキーと、一度も使っていないものを数えない', async () => {
      const { seed, resolve, addAccessToken, addPasskey } = setup();
      const old = seed.addLocalActor('old');
      const unused = seed.addLocalActor('unused');
      addAccessToken(old.userId, NOW - 30 * DAY_MS - 1);
      addPasskey(old.userId, NOW - 30 * DAY_MS - 1);
      addAccessToken(unused.userId, null);
      addPasskey(unused.userId, null);

      const stats = await resolve();

      expect([stats.activeUserCountMonth, stats.activeUserCountHalfYear]).toEqual([0, 1]);
    });

    it('userId が NULL のトークンを数えない', async () => {
      const { seed, resolve, addAccessToken } = setup();
      seed.addLocalActor('kosui');
      addAccessToken(null, NOW - DAY_MS);

      expect((await resolve()).activeUserCountMonth).toBe(0);
    });

    it('投稿とトークンとパスキーのすべてがある利用者を1人と数える', async () => {
      const { seed, resolve, addAccessToken, addPasskey } = setup();
      const everything = seed.addLocalActor('everything');
      const other = seed.addLocalActor('other');
      seed.addLocalPost(everything, NOW - DAY_MS);
      addAccessToken(everything.userId, NOW - DAY_MS);
      addPasskey(everything.userId, NOW - DAY_MS);
      addAccessToken(other.userId, NOW - DAY_MS);

      expect((await resolve()).activeUserCountMonth).toBe(2);
    });
  });

  describe('domainCount', () => {
    it('同じホストのリモートアクター2人を1つのドメインと数え、別のホストで増える', async () => {
      const { seed, resolve } = setup();
      seed.addRemoteActor('alice', 'a.example');
      seed.addRemoteActor('bob', 'a.example');
      const sameHost = (await resolve()).domainCount;
      seed.addRemoteActor('carol', 'b.example');

      expect([sameHost, (await resolve()).domainCount]).toEqual([1, 2]);
    });

    it('大文字小文字だけ違うホストを1つのドメインと数える', async () => {
      const { seed, resolve } = setup();
      seed.addRemoteActor('alice', 'a.example');
      seed.addRemoteActor('bob', 'A.EXAMPLE');

      expect((await resolve()).domainCount).toBe(1);
    });

    it('ローカルアクターを数えない', async () => {
      const { seed, resolve } = setup();
      seed.addLocalActor('kosui');

      expect((await resolve()).domainCount).toBe(0);
    });

    it('ポート番号付きのホストと、パスの深い URI のホストを区別して取り出す', async () => {
      const { seed, resolve } = setup();
      seed.addRemoteActor('alice', 'a.example');
      seed.addRemoteActor('bob', 'a.example:8443');
      seed.addRemoteActor('carol', 'a.example');

      expect((await resolve()).domainCount).toBe(2);
    });

    it('パスの無い URI と、ポート付きでパスの深い URI からもホストを取り出す', async () => {
      const { resolve, addRemoteActorByUri } = setup();
      addRemoteActorByUri('https://a.example');
      addRemoteActorByUri('https://a.example/users/alice/notes/1');
      addRemoteActorByUri('https://b.example:8443');
      addRemoteActorByUri('https://b.example:8443/users/bob/notes/1');

      expect((await resolve()).domainCount).toBe(2);
    });
  });
});
