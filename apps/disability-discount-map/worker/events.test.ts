import { describe, expect, it, vi } from 'vitest';

import { handleRequest } from './index.ts';

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request('https://example.com/api/events', { method: 'POST', body, headers });

const env = (writeDataPoint = vi.fn()) => ({ ASSETS: { fetch: vi.fn() }, EVENTS: { writeDataPoint } });

describe('/api/events', () => {
  it('正しい記録を Analytics Engine に書く', async () => {
    const write = vi.fn();
    const res = await handleRequest(
      post(JSON.stringify({ type: 'place_open', placeId: 'node/1', genre: 'museum' })),
      env(write),
    );
    expect(res.status).toBe(204);
    expect(write).toHaveBeenCalledWith({
      indexes: ['place_open'],
      blobs: ['place_open', 'node/1', 'museum', '', '', '', '', '', ''],
      doubles: [0],
    });
  });

  it('形の合わない記録は書かない', async () => {
    const write = vi.fn();
    expect((await handleRequest(post('{"type":"x"}'), env(write))).status).toBe(400);
    expect((await handleRequest(post('not json'), env(write))).status).toBe(400);
    expect((await handleRequest(post('x'.repeat(3000)), env(write))).status).toBe(413);
    expect(write).not.toHaveBeenCalled();
  });

  it('よそのサイトからの記録は受けない', async () => {
    const write = vi.fn();
    const res = await handleRequest(
      post('{"type":"comment","placeId":"node/1"}', { origin: 'https://evil.example' }),
      env(write),
    );
    expect(res.status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });

  it('回数の制限を超えたら 429', async () => {
    const write = vi.fn();
    const res = await handleRequest(post('{"type":"comment","placeId":"node/1"}'), {
      ...env(write),
      EVENT_RATE_LIMIT: { limit: async () => ({ success: false }) },
    });
    expect(res.status).toBe(429);
    expect(write).not.toHaveBeenCalled();
  });

  it('POST 以外は 405、データセットが無くても落ちない', async () => {
    const get = await handleRequest(new Request('https://example.com/api/events'), env());
    expect(get.status).toBe(405);
    const res = await handleRequest(post('{"type":"comment","placeId":"node/1"}'), { ASSETS: { fetch: vi.fn() } });
    expect(res.status).toBe(204);
  });
});
