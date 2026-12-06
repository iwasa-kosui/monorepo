import { describe, expect, it, vi } from 'vitest';

import { handleRequest } from './index.ts';

const ctx = { waitUntil: () => {} };

describe('handleRequest', () => {
  it('/api/places 以外は ASSETS に任せる', async () => {
    const fetchAsset = vi.fn(async () => new Response('asset'));
    const res = await handleRequest(new Request('https://example.com/'), { ASSETS: { fetch: fetchAsset } }, ctx);
    expect(await res.text()).toBe('asset');
    expect(fetchAsset).toHaveBeenCalledOnce();
  });

  it('/api/places への POST は 405', async () => {
    const fetchAsset = vi.fn();
    const res = await handleRequest(
      new Request('https://example.com/api/places', { method: 'POST' }),
      { ASSETS: { fetch: fetchAsset } },
      ctx,
    );
    expect(res.status).toBe(405);
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it('未知の /api/ は 404', async () => {
    const fetchAsset = vi.fn();
    const res = await handleRequest(new Request('https://example.com/api/x'), { ASSETS: { fetch: fetchAsset } }, ctx);
    expect(res.status).toBe(404);
  });
});
