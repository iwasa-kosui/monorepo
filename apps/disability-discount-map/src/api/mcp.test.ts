import { describe, expect, it, vi } from 'vitest';

import { FACILITIES } from '../data/facilities.ts';
import { Facility } from '../domain/facility.ts';
import { RULES } from '../domain/rules.ts';
import { handleMcpMessage, MCP_PROTOCOL_VERSIONS, MCP_TOOLS } from './mcp.ts';
import { EXAMPLE_PLACE_ID } from './paths.ts';
import { PlaceIndex } from './place-index.ts';
import { ApiFiltersSchema, ApiPlaceSchema, ApiSearchResponseSchema } from './schema.ts';
import { RESPONSE } from './test-fixtures.ts';

const deps = { loadIndex: async () => PlaceIndex.build(RESPONSE) };
const call = (method: string, params?: Record<string, unknown>) =>
  handleMcpMessage({ jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) }, deps);
const tool = async (name: string, args: unknown) => {
  const res = await call('tools/call', { name, arguments: args });
  return (res as { result: { content: { text: string }[]; structuredContent?: unknown; isError?: boolean } }).result;
};

describe('handleMcpMessage', () => {
  it('initialize は求められた版を話せればそれを、話せなければ最新を返す', async () => {
    expect(await call('initialize', { protocolVersion: '2025-03-26' })).toMatchObject({
      id: 1,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'disability-discount-map' },
      },
    });
    expect(await call('initialize', { protocolVersion: '1999-01-01' })).toMatchObject({
      result: { protocolVersion: MCP_PROTOCOL_VERSIONS[0] },
    });
  });

  it('通知と、クライアントからの応答には何も返さない', async () => {
    expect(await handleMcpMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }, deps)).toBeUndefined();
    expect(await handleMcpMessage({ jsonrpc: '2.0', id: 1, result: {} }, deps)).toBeUndefined();
  });

  it('形の合わないメッセージと知らないメソッドは誤りを返す', async () => {
    expect(await handleMcpMessage({ hello: 1 }, deps)).toMatchObject({ id: null, error: { code: -32600 } });
    expect(await call('resources/list')).toMatchObject({ error: { code: -32601 } });
    expect(await call('tools/call', { name: 'nope' })).toMatchObject({ error: { code: -32602 } });
  });

  it('ping に空で応える', async () => {
    expect(await call('ping')).toEqual({ jsonrpc: '2.0', id: 1, result: {} });
  });

  it('ツールの一覧に入力と出力のスキーマを付ける', async () => {
    const res = (await call('tools/list')) as { result: { tools: typeof MCP_TOOLS } };
    expect(res.result.tools.map((t) => t.name)).toEqual(['search_places', 'get_place', 'list_filters']);
    for (const t of res.result.tools) {
      expect(t.inputSchema['type']).toBe('object');
      expect(t.outputSchema['type']).toBe('object');
      expect(t.annotations.readOnlyHint).toBe(true);
    }
  });

  it('search_places は Markdown と、出力のスキーマに合う構造化した結果を返す', async () => {
    const result = await tool('search_places', { q: '上野', include_chains: false });
    expect(result.content[0]?.text).toContain('### 上野の森美術館');
    const parsed = ApiSearchResponseSchema.parse(result.structuredContent);
    expect(parsed.places.map((p) => p.id)).toEqual(['rule/ueno']);
  });

  it('引数の誤りはツールの誤りとして返し、LLM が直せるようにする', async () => {
    const result = await tool('search_places', { lat: 35 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('lat と lon は一緒に指定してください');
  });

  it('get_place は 1 件を返し、無い id は誤りにする', async () => {
    expect(ApiPlaceSchema.parse((await tool('get_place', { id: 'rule/cinema' })).structuredContent).name).toBe(
      '立川シネマ',
    );
    expect((await tool('get_place', { id: 'rule/none' })).isError).toBe(true);
  });

  it('get_place の説明に書いた id の例は、台帳から作る索引にある', async () => {
    const getPlace = MCP_TOOLS.find((t) => t.name === 'get_place');
    expect(JSON.stringify(getPlace?.inputSchema)).toContain(EXAMPLE_PLACE_ID);
    const index = PlaceIndex.build({ ...RESPONSE, places: Facility.toPlaces(FACILITIES, RULES) });
    const res = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'get_place', arguments: { id: EXAMPLE_PLACE_ID } },
      },
      { loadIndex: async () => index },
    );
    expect(res).toMatchObject({ result: { structuredContent: { id: EXAMPLE_PLACE_ID } } });
  });

  it('駅や現在地の周辺は、q ではなく位置で探すよう案内する', async () => {
    const res = (await call('initialize')) as { result: { instructions: string } };
    expect(res.result.instructions).toContain('駅や現在地の周辺は、q ではなく lat・lon と radius_km');
  });

  it('list_filters は絞り込みに使える値と件数を返す', async () => {
    const filters = ApiFiltersSchema.parse((await tool('list_filters', {})).structuredContent);
    expect(filters.total).toBe(4);
    expect(filters.prefectures.find((p) => p.name === '大阪府')?.count).toBe(1);
  });

  it('データを読めなければ JSON-RPC の誤りを返す', async () => {
    const res = await handleMcpMessage(
      { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'list_filters', arguments: {} } },
      { loadIndex: vi.fn(async () => Promise.reject(new Error('x'))) },
    );
    expect(res).toMatchObject({ id: 9, error: { code: -32603 } });
  });
});
