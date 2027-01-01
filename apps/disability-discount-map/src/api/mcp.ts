import { z } from 'zod';

import { SITE_NAME } from '../seo/site.ts';
import { placeMarkdown, searchMarkdown, toApiPlace, toApiSearchResponse, vocabulary } from './format.ts';
import { EXAMPLE_PLACE_ID } from './paths.ts';
import type { PlaceIndex } from './place-index.ts';
import { findPlace, PlaceQuerySchema, searchPlaces } from './place-query.ts';
import { ApiFiltersSchema, type ApiPlace, ApiPlaceSchema, ApiSearchResponseSchema } from './schema.ts';

/**
 * MCP（Model Context Protocol）のサーバー。Streamable HTTP の POST だけを受け、状態は持たない。
 * https://modelcontextprotocol.io/specification/2025-06-18/basic/transports#streamable-http
 * JSON-RPC のメッセージを受けて、返すメッセージを作るところまでをここに書き、HTTP は worker/llm-api.ts に任せる。
 */

/** 新しい順。クライアントが求めた版を話せればそれを、話せなければ最新を返す */
export const MCP_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;

const SERVER_INFO = { name: 'disability-discount-map', title: SITE_NAME, version: '1.0.0' } as const;

const INSTRUCTIONS = [
  '日本国内で、障害者手帳の提示により入場料・利用料が割引・無料になる施設を探すためのツールです。',
  'search_places で地名・施設名・種類や現在地から探し、get_place で 1 件の詳細を取ります。',
  '駅や現在地の周辺は、q ではなく lat・lon と radius_km で探してください。q に駅名を入れると、名前や地名にその語を含む場所しか返りません。',
  'ジャンル・種類・条件の id は list_filters で分かります。',
  '料金や制度は変わることがあるため、答えるときは source_url の公式ページで確かめるよう利用者に伝えてください。',
].join('\n');

const GetPlaceSchema = z.object({
  id: z.string().min(1).describe(`場所の id（search_places の結果の id。例: ${EXAMPLE_PLACE_ID}）`),
});

const jsonSchema = (schema: z.ZodType, io: 'input' | 'output' = 'input'): Record<string, unknown> => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema, { io }) as Record<string, unknown>;
  return rest;
};

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

export const MCP_TOOLS = [
  {
    name: 'search_places',
    title: '障害者割引のある場所を探す',
    description:
      '障害者手帳で割引・無料になる日本の施設（博物館・美術館・動物園・水族館・公園・寺社・映画館・テーマパーク・温浴施設・カラオケ・交通機関など）を探す。キーワード（施設名・地名・種類）、緯度経度と半径、ジャンル・種類・都道府県・条件（本人無料・介助者も無料・ミライロID可など）で絞り込める。本人と介助者の料金、条件、出典の公式ページの URL を返す。',
    inputSchema: jsonSchema(PlaceQuerySchema),
    outputSchema: jsonSchema(ApiSearchResponseSchema, 'output'),
    annotations: READ_ONLY,
  },
  {
    name: 'get_place',
    title: '場所の詳細',
    description: 'search_places で見つけた場所 1 件の、割引・条件・出典・公式サイト・電話・営業時間などを返す。',
    inputSchema: jsonSchema(GetPlaceSchema),
    outputSchema: jsonSchema(ApiPlaceSchema, 'output'),
    annotations: READ_ONLY,
  },
  {
    name: 'list_filters',
    title: '絞り込みに使える値',
    description: 'search_places の genre・category・conditions・prefecture に使える id と名前、それぞれの件数を返す。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    outputSchema: jsonSchema(ApiFiltersSchema, 'output'),
    annotations: READ_ONLY,
  },
] as const;

type JsonRpcId = string | number;
type JsonRpcResponse =
  | Readonly<{ jsonrpc: '2.0'; id: JsonRpcId | null; result: unknown }>
  | Readonly<{ jsonrpc: '2.0'; id: JsonRpcId | null; error: { code: number; message: string; data?: unknown } }>;

const JsonRpcMessageSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
});

export const JSON_RPC_ERRORS = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internal: -32603,
} as const;

const ok = (id: JsonRpcId, result: unknown): JsonRpcResponse => ({ jsonrpc: '2.0', id, result });
export const rpcError = (id: JsonRpcId | null, code: number, message: string, data?: unknown): JsonRpcResponse => ({
  jsonrpc: '2.0',
  id,
  error: data === undefined ? { code, message } : { code, message, data },
});

export type McpDeps = Readonly<{ loadIndex: () => Promise<PlaceIndex> }>;

const toolResult = (text: string, structuredContent: unknown) => ({
  content: [{ type: 'text', text }],
  structuredContent,
});

/** 引数の誤りなどは、プロトコルの誤りではなくツールの結果として返し、LLM が直せるようにする */
const toolError = (text: string) => ({ content: [{ type: 'text', text }], isError: true });

const issuesText = (error: z.ZodError): string =>
  `引数が正しくありません: ${error.issues.map((i) => `${i.path.join('.') || '(全体)'}: ${i.message}`).join(' / ')}`;

const callTool = async (name: string, args: unknown, deps: McpDeps) => {
  switch (name) {
    case 'search_places': {
      const parsed = PlaceQuerySchema.safeParse(args ?? {});
      if (!parsed.success) return toolError(issuesText(parsed.error));
      const index = await deps.loadIndex();
      const response = toApiSearchResponse(index, searchPlaces(index, parsed.data), parsed.data.offset);
      return toolResult(searchMarkdown(response), response);
    }
    case 'get_place': {
      const parsed = GetPlaceSchema.safeParse(args ?? {});
      if (!parsed.success) return toolError(issuesText(parsed.error));
      const index = await deps.loadIndex();
      const row = findPlace(index, parsed.data.id);
      if (row === undefined) {
        const message = `id が ${parsed.data.id} の場所はありません。search_places で探し直してください。`;
        return toolError(message);
      }
      const place: ApiPlace = toApiPlace(index, row);
      return toolResult(placeMarkdown(place), place);
    }
    case 'list_filters': {
      const v = vocabulary(await deps.loadIndex());
      return toolResult(JSON.stringify(v), v);
    }
    default:
      return undefined;
  }
};

/**
 * JSON-RPC のメッセージ 1 件を処理する。通知（id の無いメッセージ）には何も返さない（undefined）
 */
export const handleMcpMessage = async (message: unknown, deps: McpDeps): Promise<JsonRpcResponse | undefined> => {
  const parsed = JsonRpcMessageSchema.safeParse(message);
  if (!parsed.success || parsed.data.method === undefined) {
    // 応答（result・error）は、このサーバーから要求を送らないので受け取っても捨てる
    if (parsed.success && parsed.data.id !== undefined && parsed.data.method === undefined) return undefined;
    return rpcError(null, JSON_RPC_ERRORS.invalidRequest, 'Invalid Request');
  }
  const { id, method, params } = parsed.data;
  if (id === undefined) return undefined;
  switch (method) {
    case 'initialize': {
      const requested = params?.['protocolVersion'];
      const protocolVersion = MCP_PROTOCOL_VERSIONS.find((v) => v === requested) ?? MCP_PROTOCOL_VERSIONS[0];
      return ok(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return ok(id, {});
    case 'tools/list':
      return ok(id, { tools: MCP_TOOLS });
    case 'tools/call': {
      const name = params?.['name'];
      if (typeof name !== 'string') return rpcError(id, JSON_RPC_ERRORS.invalidParams, 'name がありません');
      let result: Awaited<ReturnType<typeof callTool>>;
      try {
        result = await callTool(name, params?.['arguments'], deps);
      } catch {
        return rpcError(id, JSON_RPC_ERRORS.internal, 'データを読めませんでした。しばらくしてから試してください');
      }
      if (result === undefined) return rpcError(id, JSON_RPC_ERRORS.invalidParams, `Unknown tool: ${name}`);
      return ok(id, result);
    }
    default:
      return rpcError(id, JSON_RPC_ERRORS.methodNotFound, `Method not found: ${method}`);
  }
};
