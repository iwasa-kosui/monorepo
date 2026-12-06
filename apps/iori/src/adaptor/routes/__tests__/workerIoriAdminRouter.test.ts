import { describe, expect, it } from 'vitest';

import { InviteToken } from '../../../domain/registration/inviteToken.ts';
import { setupReadApi } from './helper/mastodonReadHarness.ts';
import { ORIGIN } from './helper/oauthHarness.ts';

const registrationPath = '/api/iori/v1/admin/registration';
const accountsPath = '/api/iori/v1/admin/accounts';
const invitesPath = '/api/iori/v1/admin/invites';
const blockedDomainsPath = '/api/iori/v1/admin/blocked-inbox-domains';
const validPassword = 'securepassword1234';

const jsonRequest = (method: 'PUT' | 'POST' | 'DELETE', headers: Record<string, string>, body: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const setup = async (scope = 'read write') => {
  const t = setupReadApi();
  const admin = await t.signIn(scope);
  const member = await t.issueUserToken(scope);
  t.seed.addLocalActor('member', member.userId);
  const memberHeaders = { Authorization: `Bearer ${member.token}` };
  const count = (table: string) =>
    Number((t.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number | bigint }).n);
  return { ...t, admin, memberHeaders, count };
};

describe('GET /api/iori/v1/admin/registration', () => {
  it('認証なしだと 401 にする', async () => {
    const t = await setup();

    const response = await t.request(registrationPath);

    expect(response.status).toBe(401);
  });

  it('管理者には、行がなければ既定値の invite を返す', async () => {
    const t = await setup();

    const response = await t.request(registrationPath, { headers: t.admin.bearer });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ mode: 'invite' });
  });

  it('管理者でないユーザーには 403 を返す', async () => {
    const t = await setup();

    const response = await t.request(registrationPath, { headers: t.memberHeaders });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Forbidden' });
  });
});

describe('PUT /api/iori/v1/admin/registration', () => {
  it('管理者が変更すると、変更後の方式を返し、GET にも反映する', async () => {
    const t = await setup();

    const changed = await t.request(registrationPath, jsonRequest('PUT', t.admin.bearer, { mode: 'open' }));
    const read = await t.request(registrationPath, { headers: t.admin.bearer });

    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual({ mode: 'open' });
    expect(await read.json()).toEqual({ mode: 'open' });
    expect(t.count('domain_events')).toBe(1);
  });

  it('管理者でないユーザーには 403 を返し、方式を変えない', async () => {
    const t = await setup();

    const response = await t.request(registrationPath, jsonRequest('PUT', t.memberHeaders, { mode: 'open' }));

    expect(response.status).toBe(403);
    expect(t.count('registration_policy')).toBe(0);
  });

  it('管理者でないユーザーが不正な値を送っても、422 ではなく 403 を返す', async () => {
    const t = await setup();

    const response = await t.request(registrationPath, jsonRequest('PUT', t.memberHeaders, { mode: 'nobody' }));

    expect(response.status).toBe(403);
  });

  it.each([{}, { mode: 'nobody' }, { mode: 1 }])('管理者が %j を送ると 422 にし、方式を変えない', async (body) => {
    const t = await setup();

    const response = await t.request(registrationPath, jsonRequest('PUT', t.admin.bearer, body));

    expect(response.status).toBe(422);
    expect(t.count('registration_policy')).toBe(0);
  });

  it('write を満たさない scope のトークンは 403 にする', async () => {
    const t = await setup('read');

    const response = await t.request(registrationPath, jsonRequest('PUT', t.admin.bearer, { mode: 'open' }));

    expect(response.status).toBe(403);
    expect(t.count('registration_policy')).toBe(0);
  });
});

describe('POST /api/iori/v1/admin/accounts', () => {
  it('管理者がアカウントを作ると、201 で id と username を返し、member として保存する', async () => {
    const t = await setup();

    const response = await t.request(
      accountsPath,
      jsonRequest('POST', t.admin.bearer, { username: 'alice', password: validPassword }),
    );

    expect(response.status).toBe(201);
    const body = await response.json() as { id: string; username: string };
    expect(body).toEqual({ id: expect.any(String), username: 'alice' });
    expect(t.sqlite.prepare('SELECT userId, role FROM users WHERE username = ?').get('alice')).toEqual({
      userId: body.id,
      role: 'member',
    });
    expect(t.sqlite.prepare('SELECT COUNT(*) AS n FROM user_passwords WHERE userId = ?').get(body.id)).toEqual({
      n: 1,
    });
    expect(t.sqlite.prepare('SELECT uri FROM actors WHERE uri = ?').get(`${ORIGIN}/users/alice`))
      .toBeDefined();
  });

  it('登録方式が invite でも admin_created でも、管理者はアカウントを作れる', async () => {
    const t = await setup();
    await t.request(registrationPath, jsonRequest('PUT', t.admin.bearer, { mode: 'admin_created' }));

    const response = await t.request(
      accountsPath,
      jsonRequest('POST', t.admin.bearer, { username: 'alice', password: validPassword }),
    );

    expect(response.status).toBe(201);
  });

  it('ユーザー名が使われていると 409 と username_taken を返し、何も作らない', async () => {
    const t = await setup();
    const usersBefore = t.count('users');

    const response = await t.request(
      accountsPath,
      jsonRequest('POST', t.admin.bearer, { username: 'member', password: validPassword }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'username_taken' });
    expect(t.count('users')).toBe(usersBefore);
  });

  it('管理者でないユーザーには 403 を返し、不正な入力でも 422 にせず何も作らない', async () => {
    const t = await setup();
    const usersBefore = t.count('users');

    const valid = await t.request(
      accountsPath,
      jsonRequest('POST', t.memberHeaders, { username: 'alice', password: validPassword }),
    );
    const invalid = await t.request(accountsPath, jsonRequest('POST', t.memberHeaders, { username: 'alice' }));

    expect([valid.status, invalid.status]).toEqual([403, 403]);
    expect(t.count('users')).toBe(usersBefore);
  });

  it.each([
    { body: { password: validPassword }, field: 'username' },
    { body: { username: '', password: validPassword }, field: 'username' },
    { body: { username: 'alice', password: 'short' }, field: 'password' },
    { body: { username: 'alice' }, field: 'password' },
  ])('管理者が不正な入力 %j を送ると、422 で $field を示す', async ({ body, field }) => {
    const t = await setup();
    const usersBefore = t.count('users');

    const response = await t.request(accountsPath, jsonRequest('POST', t.admin.bearer, body));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: `Validation failed: ${field}` });
    expect(t.count('users')).toBe(usersBefore);
  });
});

describe('招待', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const unknownId = '00000000-0000-4000-8000-000000000000';

  const seedInvite = (
    t: Awaited<ReturnType<typeof setup>>,
    invite: { id: string; createdAt: number; expiresAt?: number; revokedAt?: number | null },
  ) =>
    t.sqlite.prepare(
      'INSERT INTO registration_invites(id, tokenHash, createdBy, createdAt, expiresAt, revokedAt) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(
      invite.id,
      `hash-${invite.id}`,
      (t.sqlite.prepare(`SELECT userId FROM users WHERE username = 'kosui'`).get() as { userId: string }).userId,
      invite.createdAt,
      invite.expiresAt ?? Date.now() + DAY,
      invite.revokedAt ?? null,
    );

  const redeemSeeded = (t: Awaited<ReturnType<typeof setup>>, inviteId: string) =>
    t.sqlite.prepare(
      `INSERT INTO registration_invite_redemptions(inviteId, userId, redeemedAt)
       VALUES (?, (SELECT userId FROM users WHERE username = 'member'), ?)`,
    ).run(inviteId, Date.now());

  const idOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  describe('POST /api/iori/v1/admin/invites', () => {
    it('管理者が発行すると 201 で id、トークン入りの url、7 日後の expiresAt を返す', async () => {
      const t = await setup();
      const before = Date.now();

      const response = await t.request(invitesPath, { method: 'POST', headers: t.admin.bearer });

      expect(response.status).toBe(201);
      const body = await response.json() as { id: string; url: string; expiresAt: string };
      expect(Object.keys(body).sort()).toEqual(['expiresAt', 'id', 'url']);
      expect(body.url).toMatch(new RegExp(`^${ORIGIN}/sign-up\\?invite=[A-Za-z0-9_-]{43}$`));
      expect(Date.parse(body.expiresAt) - before).toBeGreaterThanOrEqual(7 * DAY);
      expect(Date.parse(body.expiresAt) - before).toBeLessThan(7 * DAY + 60_000);
    });

    it('要求のホスト名が違っても、url はインスタンスの origin で作る', async () => {
      const t = await setup();

      const response = await t.app.request('https://other-host.test/api/iori/v1/admin/invites', {
        method: 'POST',
        headers: t.admin.bearer,
      });

      expect(response.status).toBe(201);
      const body = await response.json() as { url: string };
      expect(body.url.startsWith(`${ORIGIN}/sign-up?invite=`)).toBe(true);
    });

    it('DB にはトークンの SHA-256 だけを保存し、トークン自体は残さない', async () => {
      const t = await setup();

      const response = await t.request(invitesPath, { method: 'POST', headers: t.admin.bearer });

      const body = await response.json() as { id: string; url: string };
      const token = new URL(body.url).searchParams.get('invite')!;
      expect(t.sqlite.prepare('SELECT id, tokenHash FROM registration_invites').all()).toEqual([
        { id: body.id, tokenHash: await InviteToken.hash(token) },
      ]);
      const dump = JSON.stringify([
        t.sqlite.prepare('SELECT * FROM registration_invites').all(),
        t.sqlite.prepare('SELECT * FROM domain_events').all(),
      ]);
      expect(dump).not.toContain(token);
    });

    it('管理者でないユーザーには 403 を返し、招待を作らない', async () => {
      const t = await setup();

      const response = await t.request(invitesPath, { method: 'POST', headers: t.memberHeaders });

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: 'Forbidden' });
      expect(t.count('registration_invites')).toBe(0);
    });

    it('認証なしは 401、write を満たさない scope は 403 にする', async () => {
      const t = await setup('read');

      const anonymous = await t.request(invitesPath, { method: 'POST' });
      const readOnly = await t.request(invitesPath, { method: 'POST', headers: t.admin.bearer });

      expect([anonymous.status, readOnly.status]).toEqual([401, 403]);
      expect(t.count('registration_invites')).toBe(0);
    });
  });

  describe('GET /api/iori/v1/admin/invites', () => {
    it('新しい順に、状態と使った人のユーザー名を付けて返す', async () => {
      const t = await setup();
      const now = Date.now();
      seedInvite(t, { id: idOf(1), createdAt: now - 5_000 });
      seedInvite(t, { id: idOf(2), createdAt: now - 4_000, expiresAt: now - 1 });
      seedInvite(t, { id: idOf(3), createdAt: now - 3_000, revokedAt: now - 2_000 });
      seedInvite(t, { id: idOf(4), createdAt: now - 2_000 });
      redeemSeeded(t, idOf(4));

      const response = await t.request(invitesPath, { headers: t.admin.bearer });

      expect(response.status).toBe(200);
      const body = await response.json() as { invites: Array<Record<string, unknown>> };
      expect(body.invites.map(({ id, status, usedByUsername }) => ({ id, status, usedByUsername }))).toEqual([
        { id: idOf(4), status: 'used', usedByUsername: 'member' },
        { id: idOf(3), status: 'revoked', usedByUsername: null },
        { id: idOf(2), status: 'expired', usedByUsername: null },
        { id: idOf(1), status: 'active', usedByUsername: null },
      ]);
      expect(Object.keys(body.invites[0]!).sort()).toEqual([
        'createdAt',
        'expiresAt',
        'id',
        'status',
        'usedByUsername',
      ]);
      expect(body.invites[3]!.createdAt).toBe(new Date(now - 5_000).toISOString());
    });

    it('招待が 101 件あっても、新しい 100 件だけを返す', async () => {
      const t = await setup();
      for (let n = 1; n <= 101; n += 1) seedInvite(t, { id: idOf(n), createdAt: 1_000 + n });

      const response = await t.request(invitesPath, { headers: t.admin.bearer });

      const body = await response.json() as { invites: Array<{ id: string }> };
      expect(body.invites).toHaveLength(100);
      expect(body.invites[0]!.id).toBe(idOf(101));
      expect(body.invites.some((invite) => invite.id === idOf(1))).toBe(false);
    });

    it('管理者でないユーザーには 403、認証なしには 401 を返す', async () => {
      const t = await setup();

      const member = await t.request(invitesPath, { headers: t.memberHeaders });
      const anonymous = await t.request(invitesPath);

      expect([member.status, anonymous.status]).toEqual([403, 401]);
    });
  });

  describe('DELETE /api/iori/v1/admin/invites/:id', () => {
    it('未使用の招待を取り消すと 204 を返し、一覧では revoked になる', async () => {
      const t = await setup();
      const issued = await (await t.request(invitesPath, { method: 'POST', headers: t.admin.bearer })).json() as {
        id: string;
      };

      const response = await t.request(`${invitesPath}/${issued.id}`, { method: 'DELETE', headers: t.admin.bearer });

      expect(response.status).toBe(204);
      const list = await (await t.request(invitesPath, { headers: t.admin.bearer })).json() as {
        invites: Array<{ id: string; status: string }>;
      };
      expect(list.invites).toMatchObject([{ id: issued.id, status: 'revoked' }]);
      expect(
        t.sqlite.prepare(`SELECT COUNT(*) AS n FROM domain_events WHERE eventName = 'registrationInvite.revoked'`)
          .get(),
      ).toEqual({ n: 1 });
    });

    it('取り消し済みの招待をもう一度取り消しても 204 を返し、イベントを増やさない', async () => {
      const t = await setup();
      seedInvite(t, { id: idOf(1), createdAt: 1_000 });
      await t.request(`${invitesPath}/${idOf(1)}`, { method: 'DELETE', headers: t.admin.bearer });

      const again = await t.request(`${invitesPath}/${idOf(1)}`, { method: 'DELETE', headers: t.admin.bearer });

      expect(again.status).toBe(204);
      expect(
        t.sqlite.prepare(`SELECT COUNT(*) AS n FROM domain_events WHERE eventName = 'registrationInvite.revoked'`)
          .get(),
      ).toEqual({ n: 1 });
    });

    it.each([unknownId, 'not-a-uuid'])('存在しない招待 %s には 404 を返す', async (id) => {
      const t = await setup();

      const response = await t.request(`${invitesPath}/${id}`, { method: 'DELETE', headers: t.admin.bearer });

      expect(response.status).toBe(404);
    });

    it('使用済みの招待には 409 と invite_used を返し、取り消さない', async () => {
      const t = await setup();
      seedInvite(t, { id: idOf(1), createdAt: 1_000 });
      redeemSeeded(t, idOf(1));

      const response = await t.request(`${invitesPath}/${idOf(1)}`, { method: 'DELETE', headers: t.admin.bearer });

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'invite_used' });
      expect(t.sqlite.prepare('SELECT revokedAt FROM registration_invites').get()).toEqual({ revokedAt: null });
    });

    it('管理者でないユーザーには 403 を返し、取り消さない', async () => {
      const t = await setup();
      seedInvite(t, { id: idOf(1), createdAt: 1_000 });

      const response = await t.request(`${invitesPath}/${idOf(1)}`, { method: 'DELETE', headers: t.memberHeaders });

      expect(response.status).toBe(403);
      expect(t.sqlite.prepare('SELECT revokedAt FROM registration_invites').get()).toEqual({ revokedAt: null });
    });
  });
});

describe('受信を拒否するドメイン', () => {
  const addDomain = (t: Awaited<ReturnType<typeof setup>>, domain: unknown) =>
    t.request(blockedDomainsPath, jsonRequest('POST', t.admin.bearer, { domain }));

  describe('GET /api/iori/v1/admin/blocked-inbox-domains', () => {
    it('認証なしだと 401 にする', async () => {
      const t = await setup();

      expect((await t.request(blockedDomainsPath)).status).toBe(401);
    });

    it('管理者には、行がなければ空の一覧を返す', async () => {
      const t = await setup();

      const response = await t.request(blockedDomainsPath, { headers: t.admin.bearer });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ domains: [] });
    });

    it('管理者でないユーザーには 403 を返す', async () => {
      const t = await setup();
      await addDomain(t, 'blocked.example');

      const response = await t.request(blockedDomainsPath, { headers: t.memberHeaders });

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: 'Forbidden' });
    });
  });

  describe('POST /api/iori/v1/admin/blocked-inbox-domains', () => {
    it('管理者が追加すると、正規化したドメインを 201 で返し、一覧に反映する', async () => {
      const t = await setup();

      const added = await addDomain(t, 'HTTPS://Blocked.Example./users/alice');
      const listed = await t.request(blockedDomainsPath, { headers: t.admin.bearer });

      expect(added.status).toBe(201);
      expect(await added.json()).toEqual({ domain: 'blocked.example', createdAt: expect.any(String) });
      expect(await listed.json()).toEqual({
        domains: [{ domain: 'blocked.example', createdAt: expect.any(String) }],
      });
      expect(t.count('domain_events')).toBe(1);
    });

    it('すでに追加済みのドメインは、別の書き方でも 409 にし、追加しない', async () => {
      const t = await setup();
      await addDomain(t, 'blocked.example');

      const response = await addDomain(t, 'https://BLOCKED.example/');

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'domain_already_blocked' });
      expect(t.count('blocked_inbox_domains')).toBe(1);
    });

    it('管理者でないユーザーには、不正な値でも 422 ではなく 403 を返し、追加しない', async () => {
      const t = await setup();

      const valid = await t.request(
        blockedDomainsPath,
        jsonRequest('POST', t.memberHeaders, { domain: 'blocked.example' }),
      );
      const invalid = await t.request(blockedDomainsPath, jsonRequest('POST', t.memberHeaders, { domain: 'online' }));

      expect([valid.status, invalid.status]).toEqual([403, 403]);
      expect(t.count('blocked_inbox_domains')).toBe(0);
    });

    it.each([{}, { domain: '' }, { domain: 'localhost' }, { domain: '127.0.0.1' }, { domain: 1 }])(
      '管理者が %j を送ると 422 にし、追加しない',
      async (body) => {
        const t = await setup();

        const response = await t.request(blockedDomainsPath, jsonRequest('POST', t.admin.bearer, body));

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: 'Validation failed: domain' });
        expect(t.count('blocked_inbox_domains')).toBe(0);
      },
    );

    it('write を満たさない scope のトークンは 403 にする', async () => {
      const t = await setup('read');

      const response = await addDomain(t, 'blocked.example');

      expect(response.status).toBe(403);
      expect(t.count('blocked_inbox_domains')).toBe(0);
    });
  });

  describe('DELETE /api/iori/v1/admin/blocked-inbox-domains/:domain', () => {
    it('管理者が削除すると 204 を返し、一覧から消える', async () => {
      const t = await setup();
      await addDomain(t, 'blocked.example');
      await addDomain(t, 'kept.example');

      const response = await t.request(`${blockedDomainsPath}/blocked.example`, {
        method: 'DELETE',
        headers: t.admin.bearer,
      });

      expect(response.status).toBe(204);
      expect(t.sqlite.prepare('SELECT domain FROM blocked_inbox_domains').all()).toEqual([
        { domain: 'kept.example' },
      ]);
    });

    it('追加されていないドメイン、ドメインとして不正な値は 404 を返す', async () => {
      const t = await setup();

      const unknown = await t.request(`${blockedDomainsPath}/unknown.example`, {
        method: 'DELETE',
        headers: t.admin.bearer,
      });
      const invalid = await t.request(`${blockedDomainsPath}/online`, { method: 'DELETE', headers: t.admin.bearer });

      expect([unknown.status, invalid.status]).toEqual([404, 404]);
      expect(await unknown.json()).toEqual({ error: 'domain_not_found' });
    });

    it('管理者でないユーザーには 403 を返し、削除しない', async () => {
      const t = await setup();
      await addDomain(t, 'blocked.example');

      const response = await t.request(`${blockedDomainsPath}/blocked.example`, {
        method: 'DELETE',
        headers: t.memberHeaders,
      });

      expect(response.status).toBe(403);
      expect(t.count('blocked_inbox_domains')).toBe(1);
    });
  });
});
