import { describe, expect, it } from 'vitest';

import type { InstanceSettings } from './domain/instanceSettings/instanceSettings.ts';
import { UserId } from './domain/user/userId.ts';
import { createWorkerPageFallback, type WorkerPageIdentity } from './workerPageFallback.ts';

const settingsOf = (overrides: Partial<InstanceSettings> = {}): InstanceSettings => ({
  siteName: 'My Site',
  siteDescription: 'A site for tests',
  aboutText: '',
  timeZone: 'UTC',
  locale: 'ja',
  botPersona: '',
  ...overrides,
});

const fallback = (request: Request, identity?: WorkerPageIdentity, overrides: Partial<InstanceSettings> = {}) =>
  createWorkerPageFallback(request, identity, async () => settingsOf(overrides));

const loggedIn = () => ({ isLoggedIn: true, userId: UserId.generate() });

describe('createWorkerPageFallback', () => {
  it.each([
    '/federated',
    '/bookmarks',
    '/settings',
    '/messages/3kconvo/',
    '/messages/fediverse/WyJhIl0',
    '/bluesky/profile/alice.bsky.social/',
    '/bluesky/profile/did:plc:abc/post/3kxyz',
  ])('redirects the private page %s to /sign-in when logged out, without caching', async (path) => {
    const response = await fallback(new Request(`https://worker.test${path}`));

    expect(response?.status).toBe(302);
    expect(response?.headers.get('Location')).toBe('/sign-in');
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    expect(await response?.text()).toBe('');
  });

  it('redirects a private page for an expired session cookie', async () => {
    const response = await fallback(
      new Request('https://worker.test/bookmarks', { headers: { Cookie: 'sessionId=expired' } }),
      { isLoggedIn: false },
    );

    expect(response?.status).toBe(302);
    expect(response?.headers.get('Location')).toBe('/sign-in');
  });

  it.each(['/bookmarks', '/settings', '/bluesky/profile/did:plc:abc/post/3kxyz'])(
    'renders the private page %s for a logged-in user with no-store and noindex',
    async (path) => {
      const response = await fallback(new Request(`https://worker.test${path}`), loggedIn());

      expect(response?.status).toBe(200);
      expect(response?.headers.get('Cache-Control')).toBe('no-store');
      expect(response?.headers.get('X-Robots-Tag')).toBe('noindex');
      expect(await response?.text()).toContain('<meta name="robots" content="noindex">');
    },
  );

  it.each([
    '/posts',
    '/posts/a/b',
    '/not-a-page',
    '/bluesky/profile/',
    '/bluesky/profile/a/b',
    '/bluesky/profile/alice.bsky.social/post/3kxyz',
    '/bluesky/profile/did:plc:abc/post/3kxyz/extra',
    '/messages/a/b',
    '/messagesx',
    '/messages/fediverse/',
    '/feeds/a',
  ])('does not claim %s', async (path) => {
    expect(await fallback(new Request(`https://worker.test${path}`), loggedIn())).toBeUndefined();
  });

  it('does not add noindex to public pages', async () => {
    const response = await fallback(new Request('https://worker.test/about'));

    expect(response?.headers.get('X-Robots-Tag')).toBeNull();
    expect(await response?.text()).not.toContain('name="robots"');
  });

  it('/sign-up の応答にだけ Referrer-Policy: no-referrer を付ける', async () => {
    const signUp = await fallback(new Request('https://worker.test/sign-up?invite=token'));
    const signIn = await fallback(new Request('https://worker.test/sign-in'));

    expect(signUp?.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(signIn?.headers.get('Referrer-Policy')).toBeNull();
  });

  it('embeds prefetch-only speculation rules that never target /auth or prerender', async () => {
    const response = await fallback(new Request('https://worker.test/about'));
    const html = (await response?.text()) ?? '';
    const match = /<script type="speculationrules">([^<]*)<\/script>/.exec(html);

    expect(match).not.toBeNull();
    const rules = JSON.parse(match?.[1] ?? '{}') as { prefetch?: { eagerness?: string }[]; prerender?: unknown };
    expect(rules.prerender).toBeUndefined();
    expect(match?.[1]).not.toContain('prerender');
    expect(match?.[1]).not.toContain('/auth');
  });

  it('title、description、html の lang、ホーム画面のアプリ名、殻のサイト名とタイムゾーンに、設定を使う', async () => {
    const html = await (await fallback(new Request('https://worker.test/about')))?.text() ?? '';

    expect(html).toContain('<html lang="ja">');
    expect(html).toContain('<title>About | My Site</title>');
    expect(html).toContain('<meta name="description" content="A site for tests">');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="My Site">');
    expect(html).toContain('data-site-name="My Site"');
    expect(html).toContain('data-time-zone="UTC"');
  });

  it('殻の #root に、設定の言語を data-locale として埋める', async () => {
    const html = await (await fallback(new Request('https://worker.test/about')))?.text() ?? '';

    expect(html).toContain('data-locale="ja"');
  });

  it('日本語のページ名を辞書から引いて title にする', async () => {
    const html = await (await fallback(new Request('https://worker.test/search'), loggedIn()))?.text() ?? '';

    expect(html).toContain('<title>検索 | My Site</title>');
  });

  it('ホームの title はサイト名だけにする', async () => {
    const html = await (await fallback(new Request('https://worker.test/')))?.text() ?? '';

    expect(html).toContain('<title>My Site</title>');
  });

  it('説明が空なら description にサイト名を使う', async () => {
    const html = await (await fallback(new Request('https://worker.test/about'), undefined, { siteDescription: '' }))
      ?.text() ?? '';

    expect(html).toContain('<meta name="description" content="My Site">');
  });

  it('サイト名の HTML を無効にして埋め込む', async () => {
    const html = await (await fallback(new Request('https://worker.test/about'), undefined, {
      siteName: '<script>alert("x")</script>',
    }))?.text() ?? '';

    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });
});
