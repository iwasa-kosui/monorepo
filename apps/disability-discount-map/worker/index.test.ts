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
