import { describe, expect, it } from 'vitest';

import { setupReadApi } from './helper/mastodonReadHarness.ts';
import { ORIGIN } from './helper/oauthHarness.ts';

const registrationPath = '/api/iori/v1/admin/registration';
const accountsPath = '/api/iori/v1/admin/accounts';
const validPassword = 'securepassword1234';

const jsonRequest = (method: 'PUT' | 'POST', headers: Record<string, string>, body: unknown) => ({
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
