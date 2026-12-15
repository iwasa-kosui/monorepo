import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PlaceIndex } from '../src/api/place-index.ts';
import { RESPONSE } from '../src/api/test-fixtures.ts';
import { handleRequest } from './index.ts';
import { resetPlaceIndexCache } from './llm-api.ts';

const INDEX = JSON.stringify(PlaceIndex.build(RESPONSE));

const assets = (index: string | null = INDEX) =>
  vi.fn(async (req: Request) =>
    new URL(req.url).pathname === '/data/place-index.json' && index !== null
      ? new Response(index, { headers: { 'content-type': 'application/json' } })
      : new Response('<html>', { headers: { 'content-type': 'text/html' } })
  );

const request = (path: string, init?: RequestInit, fetchAsset = assets()) =>
  handleRequest(new Request(`https://disability.kosui.me${path}`, init), { ASSETS: { fetch: fetchAsset } } as never);

const mcp = (body: unknown, fetchAsset = assets()) =>
  request(
    '/mcp',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
    fetchAsset,
  );

beforeEach(() => resetPlaceIndexCache());

describe('/api/v1/places', () => {
  it('条件で探して JSON を返し、どこからでも読めるようにする', async () => {
    const res = await request('/api/v1/places?q=上野&include_chains=false');
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const body = (await res.json()) as { total: number; places: { id: string }[]; notice: string };
    expect(body.total).toBe(1);
    expect(body.places[0]?.id).toBe('rule/ueno');
    expect(body.notice).toContain('公式ページ');
  });

  it('format=markdown なら Markdown で返す', async () => {
    const res = await request('/api/v1/places?near=35.68,139.76&radius_km=10&format=markdown');
    expect(res.headers.get('content-type')).toContain('text/markdown');
    expect(await res.text()).toContain('- 距離: ');
  });

  it('条件が正しくなければ、どこが違うかを 400 で返す', async () => {
    const res = await request('/api/v1/places?genre=nope&limit=0');
    expect(res.status).toBe(400);
    const body = (await res.json()) as { issues: { path: string }[] };
    expect(body.issues.map((i) => i.path).toSorted()).toEqual(['genre.0', 'limit']);
  });

  it('/ を含む id の場所を、そのままでも %2F でも引ける', async () => {
    expect(((await (await request('/api/v1/places/rule/cinema')).json()) as { name: string }).name).toBe('立川シネマ');
    expect((await request('/api/v1/places/rule%2Fcinema?format=markdown')).status).toBe(200);
    expect((await request('/api/v1/places/rule/none')).status).toBe(404);
  });

  it('索引は一度だけ読む', async () => {
    const fetchAsset = assets();
    await request('/api/v1/places', undefined, fetchAsset);
    await request('/api/v1/filters', undefined, fetchAsset);
    expect(fetchAsset).toHaveBeenCalledOnce();
  });

  it('索引が無ければ（index.html が返っても）503 にし、次は読み直す', async () => {
    const missing = assets(null);
    expect((await request('/api/v1/places', undefined, missing)).status).toBe(503);
    expect((await request('/api/v1/places')).status).toBe(200);
  });

  it('GET 以外は 405、知らないパスは 404、OPTIONS には CORS で応える', async () => {
    expect((await request('/api/v1/places', { method: 'POST' })).status).toBe(405);
    expect((await request('/api/v1/nope')).status).toBe(404);
    const preflight = await request('/api/v1/places', { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-methods')).toContain('GET');
  });
});

describe('/api/v1/filters', () => {
  it('絞り込みに使える値と件数を返す', async () => {
    const body = (await (await request('/api/v1/filters')).json()) as { total: number };
    expect(body.total).toBe(4);
  });
});

describe('/mcp', () => {
  it('JSON-RPC の要求に JSON で応える', async () => {
    const res = await mcp({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'search_places', arguments: { q: '水族館' } },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    const body = (await res.json()) as { id: number; result: { structuredContent: { total: number } } };
    expect(body.id).toBe(1);
    expect(body.result.structuredContent.total).toBe(1);
  });

  it('まとめて送られた要求には、まとめて応える', async () => {
    const res = await mcp([
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'ping' },
    ]);
    expect(((await res.json()) as { id: number }[]).map((r) => r.id)).toEqual([1, 2]);
  });

  it('通知だけなら 202 で本文を返さない', async () => {
    const res = await mcp({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(res.status).toBe(202);
    expect(await res.text()).toBe('');
  });

  it('JSON でなければ Parse error、GET（SSE）は 405', async () => {
    const res = await request('/mcp', { method: 'POST', body: '{' });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: -32700 } });
    expect((await request('/mcp')).status).toBe(405);
  });
});
