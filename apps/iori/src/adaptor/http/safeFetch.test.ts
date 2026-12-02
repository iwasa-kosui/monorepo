import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSafeFetcher, type SafeFetchOptions } from './safeFetch.ts';

const options: SafeFetchOptions = { timeoutMs: 1000, maxBytes: 1024, maxRedirects: 3 };

const textResponse = (body: string, init: ResponseInit = {}) => new Response(body, { status: 200, ...init });
const redirect = (location: string, status = 302) => new Response(null, { status, headers: { Location: location } });

afterEach(() => vi.useRealTimers());

describe('createSafeFetcher blocked targets', () => {
  it.each([
    ['http://example.com/feed', 'blocked_url'],
    ['https://127.0.0.1/feed', 'blocked_url'],
    ['https://10.0.0.1/feed', 'blocked_url'],
    ['https://2130706433/feed', 'blocked_url'],
    ['https://[::1]/feed', 'blocked_url'],
    ['https://[2001:db8::1]/feed', 'blocked_url'],
    ['https://localhost/feed', 'blocked_url'],
    ['https://LOCALHOST./feed', 'blocked_url'],
    ['https://printer.local/feed', 'blocked_url'],
    ['https://db.internal/feed', 'blocked_url'],
    ['not a url', 'invalid_url'],
  ])('rejects %s without fetching', async (url, reason) => {
    const fetchMock = vi.fn();
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(url, options);
    expect(result).toMatchObject({ ok: false, err: { type: 'SafeFetchError', reason } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('createSafeFetcher fetching', () => {
  it('returns the body with validators and sends the user agent and extra headers', async () => {
    const fetchMock = vi.fn(async () =>
      textResponse('<rss/>', {
        headers: {
          ETag: '"abc"',
          'Last-Modified': 'Wed, 01 Jan 2026 00:00:00 GMT',
          'Content-Type': 'application/rss+xml; charset=utf-8',
        },
      })
    );
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      { ...options, headers: { 'If-None-Match': '"old"' } },
    );
    expect(result).toEqual({
      ok: true,
      val: {
        status: 200,
        body: '<rss/>',
        etag: '"abc"',
        lastModified: 'Wed, 01 Jan 2026 00:00:00 GMT',
        finalUrl: 'https://example.com/feed',
        contentType: 'application/rss+xml; charset=utf-8',
      },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.com/feed',
      expect.objectContaining({
        redirect: 'manual',
        headers: { 'User-Agent': 'iori/1.0 (+https://iori.example.invalid)', 'If-None-Match': '"old"' },
      }),
    );
  });

  it('returns ok with status 304 and no body', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 304 }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: true, val: { status: 304, finalUrl: 'https://example.com/feed' } });
    expect(result.ok && result.val.body).toBeUndefined();
  });

  it('returns an error for a failing status', async () => {
    const fetchMock = vi.fn(async () => new Response('x', { status: 503 }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'http_status', status: 503 } });
  });

  it('returns a network error when fetch throws', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('connection reset');
    });
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'network', message: 'connection reset' } });
  });
});

describe('createSafeFetcher redirects', () => {
  it('follows relative and absolute locations and reports the final url', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(redirect('/moved'))
      .mockResolvedValueOnce(redirect('https://cdn.example.net/final', 301))
      .mockResolvedValueOnce(textResponse('ok'));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: true, val: { body: 'ok', finalUrl: 'https://cdn.example.net/final' } });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://example.com/feed',
      'https://example.com/moved',
      'https://cdn.example.net/final',
    ]);
  });

  it('fails when the redirects exceed the limit', async () => {
    const fetchMock = vi.fn(async () => redirect('https://example.com/again'));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      { ...options, maxRedirects: 2 },
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'too_many_redirects' } });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it.each([
    'http://example.com/plain',
    'https://127.0.0.1/admin',
    'https://[::1]/admin',
    'https://localhost/admin',
    'https://nas.local/admin',
  ])('rejects a redirect to %s without requesting it', async (location) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(redirect(location));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'blocked_url' } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails on a redirect without Location', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 302 }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'http_status', status: 302 } });
  });
});

describe('createSafeFetcher redirects and credentials', () => {
  const credentialHeaders = {
    Authorization: 'Bearer token',
    cookie: 'session=1',
    'PROXY-AUTHORIZATION': 'Basic abc',
    'X-Api-Version': '2',
  };
  const sentHeaders = (fetchMock: ReturnType<typeof vi.fn>, call: number) =>
    new Headers((fetchMock.mock.calls[call]![1] as RequestInit).headers);

  it('drops Authorization, Cookie and Proxy-Authorization on a redirect to another origin and keeps the other headers', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(redirect('https://other.example.net/next'))
      .mockImplementationOnce(async () => textResponse('ok'));

    await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchResponse('https://example.com/start', { ...options, headers: credentialHeaders });

    const first = sentHeaders(fetchMock, 0);
    const second = sentHeaders(fetchMock, 1);
    expect(first.get('Authorization')).toBe('Bearer token');
    expect(first.get('Cookie')).toBe('session=1');
    expect(first.get('Proxy-Authorization')).toBe('Basic abc');
    expect(second.get('Authorization')).toBeNull();
    expect(second.get('Cookie')).toBeNull();
    expect(second.get('Proxy-Authorization')).toBeNull();
    expect(second.get('X-Api-Version')).toBe('2');
    expect(second.get('User-Agent')).toBe('iori/1.0 (+https://iori.example.invalid)');
  });

  it('keeps the credentials on a redirect to the same origin', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(redirect('/next'))
      .mockImplementationOnce(async () => textResponse('ok'));

    await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchResponse('https://example.com/start', { ...options, headers: credentialHeaders });

    const second = sentHeaders(fetchMock, 1);
    expect(second.get('Authorization')).toBe('Bearer token');
    expect(second.get('Cookie')).toBe('session=1');
    expect(second.get('Proxy-Authorization')).toBe('Basic abc');
  });

  it('does not restore the credentials on later hops, even when a hop returns to the first origin', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(redirect('https://other.example.net/b'))
      .mockResolvedValueOnce(redirect('https://example.com/c'))
      .mockImplementationOnce(async () => textResponse('ok'));

    await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchBytes('https://example.com/a', { ...options, headers: credentialHeaders });

    expect(sentHeaders(fetchMock, 2).get('Authorization')).toBeNull();
    expect(sentHeaders(fetchMock, 2).get('X-Api-Version')).toBe('2');
  });

  it('returns a redirect without Location as the response from fetchResponse', async () => {
    const fetchMock = vi.fn(async () => new Response('moved', { status: 302, headers: { 'X-Note': 'n' } }));

    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchResponse('https://example.com/a', options);

    expect(result).toMatchObject({ ok: true, val: { status: 302 } });
    if (result.ok) {
      expect(new TextDecoder().decode(result.val.bytes)).toBe('moved');
      expect(result.val.headers.get('X-Note')).toBe('n');
    }
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe('createSafeFetcher size limit', () => {
  it('fails when the body exceeds maxBytes and stops reading', async () => {
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        pulls += 1;
        controller.enqueue(new Uint8Array(400));
      },
    });
    const fetchMock = vi.fn(async () => new Response(stream, { status: 200 }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'too_large' } });
    expect(pulls).toBeLessThan(10);
  });

  it('fails early when Content-Length exceeds maxBytes', async () => {
    const fetchMock = vi.fn(async () => textResponse('x', { headers: { 'Content-Length': '999999' } }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'too_large' } });
  });

  it('accepts a body of exactly maxBytes', async () => {
    const fetchMock = vi.fn(async () => textResponse('a'.repeat(1024)));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      options,
    );
    expect(result).toMatchObject({ ok: true });
  });
});

describe('createSafeFetcher timeout', () => {
  it('aborts the request after timeoutMs', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      })
    );
    const pending = createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      { ...options, timeoutMs: 50 },
    );
    await vi.advanceTimersByTimeAsync(60);
    expect(await pending).toMatchObject({ ok: false, err: { reason: 'timeout' } });
  });

  it('aborts while the body is still streaming', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, init: RequestInit) => {
      const stream = new ReadableStream<Uint8Array>({
        start: (controller) => {
          init.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
        },
      });
      return Promise.resolve(new Response(stream, { status: 200 }));
    });
    const pending = createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      { ...options, timeoutMs: 50 },
    );
    await vi.advanceTimersByTimeAsync(60);
    expect(await pending).toMatchObject({ ok: false, err: { reason: 'timeout' } });
  });

  it('counts the time across redirects against timeoutMs', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((url: string, init: RequestInit) => {
      if (url === 'https://example.com/feed') {
        return new Promise<Response>((resolve) => setTimeout(() => resolve(redirect('/moved')), 40));
      }
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    });
    const pending = createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/feed',
      { ...options, timeoutMs: 50 },
    );
    await vi.advanceTimersByTimeAsync(60);
    expect(await pending).toMatchObject({ ok: false, err: { reason: 'timeout' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('createSafeFetcher fetchBytes', () => {
  it('fails with too_large and stops reading when the stream exceeds maxBytes', async () => {
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        pulls += 1;
        controller.enqueue(new Uint8Array(400));
      },
    });
    const fetchMock = vi.fn(async () => new Response(stream, { status: 200 }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchBytes(
      'https://example.com/a.png',
      options,
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'too_large' } });
    expect(pulls).toBeLessThan(10);
  });
});

describe('createSafeFetcher acceptContentType', () => {
  const onlyImages = (contentType: string | undefined) => contentType?.startsWith('image/') === true;

  it('cancels the body and fails with unsupported_content_type when the content type is rejected', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({ cancel });
    const fetchMock = vi.fn(async () =>
      new Response(stream, { status: 200, headers: { 'Content-Type': 'text/html' } })
    );
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchBytes(
      'https://example.com/a.png',
      { ...options, acceptContentType: onlyImages },
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'unsupported_content_type' } });
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('reads the body when the content type is accepted', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(new Uint8Array([1]), { status: 200, headers: { 'Content-Type': 'image/png' } })
    );
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchBytes(
      'https://example.com/a.png',
      { ...options, acceptContentType: onlyImages },
    );
    expect(result).toMatchObject({ ok: true, val: { bytes: new Uint8Array([1]) } });
  });

  it('judges the content type of the final response after redirects', async () => {
    const accept = vi.fn(onlyImages);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(redirect('/moved'))
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1]), { status: 200, headers: { 'Content-Type': 'image/png' } }),
      );
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchBytes(
      'https://example.com/a.png',
      { ...options, acceptContentType: accept },
    );
    expect(result).toMatchObject({ ok: true });
    expect(accept).toHaveBeenCalledTimes(1);
  });

  it('does not judge the content type of an error status', async () => {
    const accept = vi.fn(() => false);
    const fetchMock = vi.fn(async () => new Response('x', { status: 503 }));
    const result = await createSafeFetcher({
      origin: 'https://iori.example.invalid',
      fetch: fetchMock as unknown as typeof fetch,
    }).fetchText(
      'https://example.com/page',
      { ...options, acceptContentType: accept },
    );
    expect(result).toMatchObject({ ok: false, err: { reason: 'http_status' } });
    expect(accept).not.toHaveBeenCalled();
  });
});
