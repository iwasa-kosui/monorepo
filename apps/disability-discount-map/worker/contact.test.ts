import { describe, expect, it, vi } from 'vitest';

import { type ContactEnv, handleContact } from './contact.ts';

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://example.com/api/contact', { method: 'POST', headers, body: JSON.stringify(body) });

const setup = (send = vi.fn(async (_: unknown) => ({}))) => {
  const env: ContactEnv = { EMAIL: { send }, NOTIFY_TO: 'admin@example.com' };
  return { env, send };
};

describe('handleContact', () => {
  it('内容を管理者にメールで送り、返信先を付ける', async () => {
    const { env, send } = setup();
    const res = await handleContact(post({ kind: 'bug', body: ' 動きません ', email: 'a@example.com' }), env);
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'admin@example.com',
        replyTo: 'a@example.com',
        subject: '[障害者割引マップ] お問い合わせ（サイトの不具合）',
        text: expect.stringContaining('動きません'),
      }),
    );
  });

  it('メールアドレスは無くてもよい', async () => {
    const { env, send } = setup();
    expect((await handleContact(post({ kind: 'other', body: 'x', email: '' }), env)).status).toBe(200);
    expect(send.mock.calls[0]?.[0]).not.toHaveProperty('replyTo');
  });

  it('入力の誤り・ほかのサイトからの送信は送らずに断る', async () => {
    const { env, send } = setup();
    const bad = await handleContact(post({ kind: 'bug', body: ' ' }), env);
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: '内容を書いてください' });
    expect((await handleContact(post({ kind: 'bug', body: 'x', email: 'だめ' }), env)).status).toBe(400);
    const cross = post({ kind: 'bug', body: 'x' }, { origin: 'https://evil.example' });
    expect((await handleContact(cross, env)).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  it('見えない欄が埋まっていれば、送らずに成功と返す', async () => {
    const { env, send } = setup();
    expect((await handleContact(post({ kind: 'bug', body: 'x', website: 'spam' }), env)).status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });

  it('メールを送れなければ、送れなかったと伝える', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { env } = setup(vi.fn(async () => Promise.reject(new Error('x'))));
    expect((await handleContact(post({ kind: 'bug', body: 'x' }), env)).status).toBe(502);
    expect((await handleContact(post({ kind: 'bug', body: 'x' }), {})).status).toBe(502);
    log.mockRestore();
  });
});
