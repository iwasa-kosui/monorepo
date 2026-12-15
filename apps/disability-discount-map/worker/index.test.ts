import { describe, expect, it, vi } from 'vitest';

import { handleRequest } from './index.ts';

describe('handleRequest', () => {
  it('/api/places 以外は ASSETS に任せる', async () => {
    const fetchAsset = vi.fn(async () => new Response('asset'));
    const res = await handleRequest(new Request('https://example.com/'), { ASSETS: { fetch: fetchAsset } });
    expect(await res.text()).toBe('asset');
    expect(fetchAsset).toHaveBeenCalledOnce();
  });

  it('移る前のホストは ASSETS に渡さず正式な URL へ転送する', async () => {
    const fetchAsset = vi.fn();
    const res = await handleRequest(
      new Request('https://disability-discount-map.kosui.workers.dev/og.png'),
      { ASSETS: { fetch: fetchAsset } },
    );
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://disability.kosui.me/og.png');
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it('/api/places への POST は 405', async () => {
    const fetchAsset = vi.fn();
    const res = await handleRequest(
      new Request('https://example.com/api/places', { method: 'POST' }),
      { ASSETS: { fetch: fetchAsset } },
    );
    expect(res.status).toBe(405);
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it('未知の /api/ は 404', async () => {
    const fetchAsset = vi.fn();
    const res = await handleRequest(new Request('https://example.com/api/x'), { ASSETS: { fetch: fetchAsset } });
    expect(res.status).toBe(404);
  });
});

describe('/api/places', () => {
  const json = (body: string) => new Response(body, { headers: { 'content-type': 'application/json' } });

  it('毎日作る /places.json を返す', async () => {
    const fetchAsset = vi.fn(async (req: Request) =>
      new URL(req.url).pathname === '/places.json' ? json('{"built":true}') : new Response('', { status: 404 })
    );
    const res = await handleRequest(new Request('https://example.com/api/places'), { ASSETS: { fetch: fetchAsset } });
    expect(await res.json()).toEqual({ built: true });
    expect(res.headers.get('content-type')).toContain('application/json');
  });

  it('/places.json が無ければ（index.html が返っても）予備のスナップショットを返す', async () => {
    const fetchAsset = vi.fn(async (req: Request) =>
      new URL(req.url).pathname === '/places.snapshot.json'
        ? json('{"snapshot":true}')
        : new Response('<html>', { headers: { 'content-type': 'text/html' } })
    );
    const res = await handleRequest(new Request('https://example.com/api/places'), { ASSETS: { fetch: fetchAsset } });
    expect(await res.json()).toEqual({ snapshot: true });
  });

  it('どちらも無ければ 503', async () => {
    const fetchAsset = vi.fn(async () => new Response('', { status: 404 }));
    const res = await handleRequest(new Request('https://example.com/api/places'), { ASSETS: { fetch: fetchAsset } });
    expect(res.status).toBe(503);
  });
});

describe('Markdown の出し分け', () => {
  const fetchAsset = vi.fn(async (req: Request) =>
    new URL(req.url).pathname === '/prefectures/tokyo/index.md'
      ? new Response('# 東京都', { headers: { 'content-type': 'text/markdown' } })
      : new Response('<html>', { headers: { 'content-type': 'text/html' } })
  );

  it('Accept で Markdown を好むなら、ページの Markdown 版を返す', async () => {
    const res = await handleRequest(
      new Request('https://disability.kosui.me/prefectures/tokyo/', { headers: { accept: 'text/markdown' } }),
      { ASSETS: { fetch: fetchAsset } },
    );
    expect(await res.text()).toBe('# 東京都');
    expect(res.headers.get('content-type')).toContain('text/markdown');
    expect(res.headers.get('vary')).toBe('Accept');
  });

  it('ブラウザには HTML を返す', async () => {
    const res = await handleRequest(
      new Request('https://disability.kosui.me/prefectures/tokyo/', { headers: { accept: 'text/html,*/*;q=0.8' } }),
      { ASSETS: { fetch: fetchAsset } },
    );
    expect(await res.text()).toBe('<html>');
  });

  it('Markdown 版が無ければ（index.html が返っても）そのまま HTML を返す', async () => {
    const res = await handleRequest(
      new Request('https://disability.kosui.me/prefectures/nowhere/', { headers: { accept: 'text/markdown' } }),
      { ASSETS: { fetch: fetchAsset } },
    );
    expect(await res.text()).toBe('<html>');
  });
});

describe('Link ヘッダー', () => {
  it('HTML のページに llms.txt と OpenAPI の定義を示す', async () => {
    const fetchAsset = vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }));
    const res = await handleRequest(new Request('https://disability.kosui.me/'), { ASSETS: { fetch: fetchAsset } });
    expect(res.headers.get('link')).toContain('</llms.txt>; rel="alternate"; type="text/markdown"');
    expect(res.headers.get('link')).toContain('</openapi.json>; rel="service-desc"');
  });

  it('HTML でなければ付けない', async () => {
    const fetchAsset = vi.fn(async () => new Response('png', { headers: { 'content-type': 'image/png' } }));
    const res = await handleRequest(new Request('https://disability.kosui.me/og.png'), {
      ASSETS: { fetch: fetchAsset },
    });
    expect(res.headers.get('link')).toBeNull();
  });
});
