import { describe, expect, it } from 'vitest';

import { setupReadApi } from './helper/mastodonReadHarness.ts';

const path = '/api/iori/v1/instance-settings';

const valid = {
  siteName: 'My Site',
  siteDescription: '説明',
  aboutText: '本文',
  timeZone: 'Asia/Tokyo',
  locale: 'ja',
  botPersona: '物の見方について:\n- うのみにしない。',
};

const { botPersona: _botPersona, ...publicValid } = valid;

const put = (headers: Record<string, string>, body: unknown) => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

describe('iori のインスタンス設定 API', () => {
  it('GET は認証なしで、未保存なら ORIGIN と DEFAULT_TIME_ZONE から作った既定値を返す', async () => {
    const t = setupReadApi();

    const response = await t.request(path);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      siteName: 'iori.test',
      siteDescription: '',
      aboutText: '',
      timeZone: 'Asia/Tokyo',
      locale: 'ja',
    });
  });

  it('PUT は管理者の更新を保存して、認証なしの GET に反映する', async () => {
    const t = setupReadApi();
    const me = await t.signIn('write');

    const saved = await t.request(path, put(me.bearer, valid));
    const read = await t.request(path);

    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual(valid);
    expect(await read.json()).toEqual(publicValid);
  });

  it('GET は bot の人格文を管理者にだけ返し、認証なしや管理者ではないユーザーには返さない', async () => {
    const t = setupReadApi();
    const me = await t.signIn('write');
    const member = await t.issueUserToken('read');
    t.seed.addLocalActor('member', member.userId);
    await t.request(path, put(me.bearer, valid));

    const asAdmin = await t.request(path, { headers: me.bearer });
    const asMember = await t.request(path, { headers: { Authorization: `Bearer ${member.token}` } });
    const asAnonymous = await t.request(path);

    expect(await asAdmin.json()).toEqual(valid);
    expect(await asMember.json()).toEqual(publicValid);
    expect(await asAnonymous.json()).toEqual(publicValid);
  });

  it('PUT は管理者ではないユーザーを 403 にして、設定を変えない', async () => {
    const t = setupReadApi();
    const member = await t.issueUserToken('write');
    t.seed.addLocalActor('member', member.userId);

    const response = await t.request(path, put({ Authorization: `Bearer ${member.token}` }, valid));

    expect(response.status).toBe(403);
    expect(t.sqlite.prepare('SELECT * FROM instance_settings').all()).toEqual([]);
  });

  it('PUT は認証なしを 401 にする', async () => {
    const t = setupReadApi();

    const response = await t.request(path, put({}, valid));

    expect(response.status).toBe(401);
  });

  it('PUT は write を満たさない scope のトークンを 403 にする', async () => {
    const t = setupReadApi();
    const me = await t.signIn('read');

    const response = await t.request(path, put(me.bearer, valid));

    expect(response.status).toBe(403);
    expect(t.sqlite.prepare('SELECT * FROM instance_settings').all()).toEqual([]);
  });

  it.each([
    { ...valid, siteName: '   ' },
    { ...valid, siteName: 'a'.repeat(101) },
    { ...valid, timeZone: 'Tokyo/Nowhere' },
    { ...valid, locale: 'en' },
    { ...valid, botPersona: 'a'.repeat(10001) },
    publicValid,
    { siteName: 'My Site' },
  ])('PUT は不正な本文 %j を 400 にして、保存しない', async (body) => {
    const t = setupReadApi();
    const me = await t.signIn('write');

    const response = await t.request(path, put(me.bearer, body));

    expect(response.status).toBe(400);
    expect(t.sqlite.prepare('SELECT * FROM instance_settings').all()).toEqual([]);
  });
});
