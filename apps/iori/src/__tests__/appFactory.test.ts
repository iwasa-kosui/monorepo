import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createIoriApp } from '../appFactory.tsx';

describe('createIoriApp', () => {
  describe('AI crawler guard', () => {
    const gptBot =
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.4; +https://openai.com/gptbot)';
    const mastodon = 'Mastodon/4.3.2 (http.rb/5.2.0; +https://mastodon.social/)';
    const imageResponse = () => new Response('png', { headers: { 'Content-Type': 'image/png' } });
    const cancelImageStream = vi.fn();
    const createApp = (
      options: {
        federationMiddleware?: Parameters<typeof createIoriApp>[0]['federationMiddleware'];
        serveUpload?: Parameters<typeof createIoriApp>[0]['serveUpload'];
      } = {},
    ) =>
      createIoriApp({
        federationMiddleware: options.federationMiddleware,
        registerRoutes: (router) => {
          router.get('/img-no-ext', () => imageResponse());
          router.get('/img-stream', () =>
            new Response(new ReadableStream({ cancel: cancelImageStream }), {
              headers: { 'Content-Type': 'image/png' },
            }));
          router.get('/img-cached', () =>
            new Response('png', {
              headers: {
                'Content-Type': 'image/png',
                'Cache-Control': 'public, max-age=31536000, immutable',
                'Content-Length': '3',
                'ETag': '"abc"',
              },
            }));
        },
        serveAsset: async () => undefined,
        serveUpload: options.serveUpload ?? (async () => undefined),
        serveOgImage: async () => new Response('not implemented', { status: 501 }),
      });

    it('serves robots.txt as text/plain', async () => {
      const response = await createApp().request('/robots.txt', { headers: { 'User-Agent': mastodon } });

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(await response.text()).toContain('User-agent: GPTBot');
    });

    it('lets an AI crawler fetch a page', async () => {
      const response = await createApp().request('/health', { headers: { 'User-Agent': gptBot } });

      expect(response.status).toBe(200);
      expect(await response.text()).toBe('OK');
    });

    it('responds 403 to an AI crawler for an image path without calling serveUpload', async () => {
      const serveUpload = vi.fn(async () => imageResponse());
      const response = await createApp({ serveUpload }).request('/uploads/x.png', {
        headers: { 'User-Agent': gptBot },
      });

      expect(response.status).toBe(403);
      expect(await response.text()).toBe('Forbidden');
      expect(serveUpload).not.toHaveBeenCalled();
    });

    it('does not block an AI crawler for an image path when IORI_BLOCK_AI_CRAWLERS is off', async () => {
      const serveUpload = vi.fn(async () => imageResponse());
      const response = await createApp({ serveUpload }).request(
        '/uploads/x.png',
        { headers: { 'User-Agent': gptBot } },
        { IORI_BLOCK_AI_CRAWLERS: 'off' },
      );

      expect(response.status).toBe(200);
      expect(serveUpload).toHaveBeenCalled();
    });

    it('does not replace an image response for an AI crawler when IORI_BLOCK_AI_CRAWLERS is off', async () => {
      const response = await createApp().request(
        '/img-no-ext',
        { headers: { 'User-Agent': gptBot } },
        { IORI_BLOCK_AI_CRAWLERS: 'off' },
      );

      expect(response.status).toBe(200);
    });

    it('serves robots.txt without AI crawler rules when IORI_BLOCK_AI_CRAWLERS is off', async () => {
      const response = await createApp().request(
        '/robots.txt',
        { headers: { 'User-Agent': mastodon } },
        { IORI_BLOCK_AI_CRAWLERS: 'off' },
      );

      expect(response.status).toBe(200);
      expect(await response.text()).not.toContain('GPTBot');
    });

    it('treats an unknown IORI_BLOCK_AI_CRAWLERS value as images', async () => {
      const response = await createApp().request(
        '/uploads/x.png',
        { headers: { 'User-Agent': gptBot } },
        { IORI_BLOCK_AI_CRAWLERS: 'unknown' },
      );

      expect(response.status).toBe(403);
    });

    it('lets a Mastodon server fetch an image path', async () => {
      const serveUpload = vi.fn(async () => imageResponse());
      const response = await createApp({ serveUpload }).request('/uploads/x.png', {
        headers: { 'User-Agent': mastodon },
      });

      expect(response.status).toBe(200);
      expect(serveUpload).toHaveBeenCalledTimes(1);
    });

    it('cancels the original image body when replacing it with 403', async () => {
      cancelImageStream.mockClear();
      const response = await createApp().request('/img-stream', { headers: { 'User-Agent': gptBot } });

      expect(response.status).toBe(403);
      expect(cancelImageStream).toHaveBeenCalledTimes(1);
    });

    it('does not carry the original image headers over to the 403', async () => {
      const response = await createApp().request('/img-cached', { headers: { 'User-Agent': gptBot } });

      expect(response.status).toBe(403);
      expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(response.headers.get('Cache-Control')).toBeNull();
      expect(response.headers.get('Content-Length')).not.toBe('3');
      expect(response.headers.get('ETag')).toBeNull();
    });

    it('lets a Mastodon server fetch an image from a non-image path', async () => {
      const response = await createApp().request('/img-no-ext', { headers: { 'User-Agent': mastodon } });

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('image/png');
    });

    it('calls the federation middleware for an AI crawler only on non-image paths', async () => {
      const federation = vi.fn(async (_c: unknown, next: () => Promise<void>) => {
        await next();
      });
      const app = createApp({ federationMiddleware: federation as never });

      const robots = await app.request('/robots.txt', { headers: { 'User-Agent': gptBot } });
      expect(robots.status).toBe(200);
      expect(federation).not.toHaveBeenCalled();

      const image = await app.request('/uploads/x.png', { headers: { 'User-Agent': gptBot } });
      expect(image.status).toBe(403);
      expect(federation).not.toHaveBeenCalled();

      const page = await app.request('/health', { headers: { 'User-Agent': gptBot } });
      expect(page.status).toBe(200);
      expect(federation).toHaveBeenCalledTimes(1);
    });
  });

  describe('root error handler', () => {
    const baseAdapters = {
      federationMiddleware: undefined,
      serveAsset: async () => undefined,
      serveUpload: async () => undefined,
      serveOgImage: async () => new Response('not implemented', { status: 501 }),
    } as const;

    const throwingApp = (path: string) =>
      createIoriApp({
        ...baseAdapters,
        registerRoutes: (router) => {
          router.get(path, () => {
            throw new Error('boom');
          });
        },
      });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('returns a JSON 500 for an uncaught error under /api/', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const response = await throwingApp('/api/x').request('/api/x');

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: 'Internal server error' });
    });

    it('returns a plain text 500 for an ActivityPub Accept header', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const response = await throwingApp('/users/x').request('/users/x', {
        headers: { Accept: 'application/activity+json' },
      });

      expect(response.status).toBe(500);
      expect(response.headers.get('Content-Type')).toContain('text/plain');
      expect(await response.text()).toBe('Internal Server Error');
    });

    it('returns an HTML error page without touching the database for a browser Accept header', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const app = createIoriApp({
        ...baseAdapters,
        servePage: async () => {
          throw new Error('D1 is down');
        },
      });

      const response = await app.request('https://worker.test/users/x', {
        headers: { Accept: 'text/html,application/xhtml+xml' },
      });

      expect(response.status).toBe(500);
      expect(response.headers.get('Content-Type')).toContain('text/html');
    });

    it('does not put the request path into the error page links', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const response = await throwingApp('//evil.example/x').request('https://worker.test//evil.example/x', {
        headers: { Accept: 'text/html' },
      });
      const html = await response.text();

      expect(response.status).toBe(500);
      expect(html).toContain('href=""');
      expect(html).not.toContain('//evil.example');
    });

    it('returns an HTML 500 for /oauth/authorize opened in a browser', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const response = await throwingApp('/oauth/authorize').request('/oauth/authorize', {
        headers: { Accept: 'text/html,application/xhtml+xml' },
      });

      expect(response.status).toBe(500);
      expect(response.headers.get('Content-Type')).toContain('text/html');
      expect(await response.text()).toContain('ページを表示できませんでした');
    });

    it('returns a plain text 500 when no Accept header is sent', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const response = await throwingApp('/users/x').request('/users/x');

      expect(response.status).toBe(500);
      expect(response.headers.get('Content-Type')).toContain('text/plain');
      expect(await response.text()).toBe('Internal Server Error');
    });

    it('does not treat application/json alone as ActivityPub', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const response = await throwingApp('/users/x').request('/users/x', {
        headers: { Accept: 'application/json, text/html' },
      });

      expect(response.status).toBe(500);
      expect(response.headers.get('Content-Type')).toContain('text/html');
    });

    it('does not log the query string', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      await throwingApp('/oauth/callback').request('/oauth/callback?code=secret&state=abc');

      expect(spy).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(spy.mock.calls)).not.toContain('secret');
      expect(spy.mock.calls[0]?.[1]).toMatchObject({ method: 'GET', path: '/oauth/callback' });
    });

    it('logs only the cause stack of a DrizzleQueryError, never its parameters', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const thrown = new DrizzleQueryError(
        'insert into posts (content) values (?)',
        ['secret-body'],
        new Error('cause-message'),
      );
      const app = createIoriApp({
        ...baseAdapters,
        registerRoutes: (router) => {
          router.get('/users/x', () => {
            throw thrown;
          });
        },
      });
      await app.request('/users/x');

      const logged = spy.mock.calls[0]?.[1] as { stack: string };
      expect(logged.stack).toContain('cause-message');
      expect(logged.stack).not.toContain('secret-body');
    });

    it('returns a plain text 500 when the federation middleware throws for an ActivityPub request', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const app = createIoriApp({
        ...baseAdapters,
        federationMiddleware: async () => {
          throw new Error('federation failed');
        },
      });

      const response = await app.request('/users/x', {
        headers: { Accept: 'application/activity+json' },
      });

      expect(response.status).toBe(500);
      expect(response.headers.get('Content-Type')).toContain('text/plain');
      expect(await response.text()).toBe('Internal Server Error');
    });
  });
});
