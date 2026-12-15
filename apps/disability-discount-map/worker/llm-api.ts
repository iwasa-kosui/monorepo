import { placeMarkdown, searchMarkdown, toApiPlace, toApiSearchResponse, vocabulary } from '../src/api/format.ts';
import { handleMcpMessage, JSON_RPC_ERRORS, rpcError } from '../src/api/mcp.ts';
import { API_PATHS } from '../src/api/paths.ts';
import type { PlaceIndex } from '../src/api/place-index.ts';
import { findPlace, PlaceQuerySchema, rawQueryFromSearchParams, searchPlaces } from '../src/api/place-query.ts';
import type { ApiError } from '../src/api/schema.ts';

type Assets = Readonly<{ fetch: (request: Request) => Promise<Response> }>;

export type LlmApiEnv = Readonly<{ ASSETS: Assets }>;

/**
 * LLM 向けの API。読み取りだけで認証は無く、ブラウザで動くエージェントからも呼べるよう、どこからでも読めるようにする
 */
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-max-age': '86400',
} as const;

const CACHE = { 'cache-control': 'public, max-age=600' } as const;

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...headers },
  });

const markdownResponse = (body: string): Response =>
  new Response(body, { headers: { 'content-type': 'text/markdown; charset=utf-8', ...CORS_HEADERS, ...CACHE } });

const errorResponse = (status: number, error: ApiError): Response =>
  jsonResponse(error, status, { 'cache-control': 'no-store' });

/** 索引は版ごとに変わらない静的ファイルなので、isolate の間は読んだものを使い回す */
let cachedIndex: Promise<PlaceIndex> | undefined;

/** テストで、読み込んだ索引を捨てる */
export const resetPlaceIndexCache = (): void => {
  cachedIndex = undefined;
};

class IndexUnavailableError extends Error {}

const loadIndex = (request: Request, env: LlmApiEnv): Promise<PlaceIndex> => {
  cachedIndex ??= (async () => {
    const res = await env.ASSETS.fetch(new Request(new URL(API_PATHS.placeIndex, request.url)));
    // SPA の設定で、無いファイルには index.html が返ることがあるので、JSON かどうかも見る
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) {
      throw new IndexUnavailableError(`索引を読めませんでした（HTTP ${res.status}）`);
    }
    return (await res.json()) as PlaceIndex;
  })().catch((e: unknown) => {
    cachedIndex = undefined;
    throw e;
  });
  return cachedIndex;
};

const unavailable = (): Response => errorResponse(503, { error: 'データの準備中です。しばらくしてから試してください' });

const wantsMarkdown = (url: URL): boolean => url.searchParams.get('format') === 'markdown';

const handleSearch = async (request: Request, env: LlmApiEnv, url: URL): Promise<Response> => {
  const parsed = PlaceQuerySchema.safeParse(rawQueryFromSearchParams(url.searchParams));
  if (!parsed.success) {
    return errorResponse(400, {
      error: '検索の条件が正しくありません',
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  const index = await loadIndex(request, env);
  const body = toApiSearchResponse(index, searchPlaces(index, parsed.data), parsed.data.offset);
  return wantsMarkdown(url) ? markdownResponse(searchMarkdown(body)) : jsonResponse(body, 200, CACHE);
};

const handlePlace = async (request: Request, env: LlmApiEnv, url: URL, id: string): Promise<Response> => {
  const index = await loadIndex(request, env);
  const row = findPlace(index, id);
  if (row === undefined) return errorResponse(404, { error: `id が ${id} の場所はありません` });
  const place = toApiPlace(index, row);
  return wantsMarkdown(url) ? markdownResponse(`${placeMarkdown(place)}\n`) : jsonResponse(place, 200, CACHE);
};

const handleMcp = async (request: Request, env: LlmApiEnv): Promise<Response> => {
  // サーバーから送るメッセージは無いので、SSE のストリーム（GET）は開かない
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST, OPTIONS', ...CORS_HEADERS } });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(rpcError(null, JSON_RPC_ERRORS.parse, 'Parse error'), 400);
  }
  const deps = { loadIndex: () => loadIndex(request, env) };
  const responses = Array.isArray(body)
    ? (await Promise.all(body.map((m) => handleMcpMessage(m, deps)))).filter((r) => r !== undefined)
    : [await handleMcpMessage(body, deps)].filter((r) => r !== undefined);
  // 通知と応答だけなら、返す本文は無い
  if (responses.length === 0) return new Response(null, { status: 202, headers: CORS_HEADERS });
  return jsonResponse(Array.isArray(body) ? responses : responses[0]);
};

const isLlmApiPath = (pathname: string): boolean =>
  pathname === API_PATHS.mcp || pathname === '/api/v1' || pathname.startsWith('/api/v1/');

/**
 * /api/v1/* と /mcp を受ける。それ以外のパスなら undefined を返す
 */
export const handleLlmApi = async (request: Request, env: LlmApiEnv): Promise<Response | undefined> => {
  const url = new URL(request.url);
  const { pathname } = url;
  if (!isLlmApiPath(pathname)) return undefined;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  try {
    if (pathname === API_PATHS.mcp) return await handleMcp(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { allow: 'GET, HEAD, OPTIONS', ...CORS_HEADERS },
      });
    }
    if (pathname === API_PATHS.places) return await handleSearch(request, env, url);
    if (pathname.startsWith(`${API_PATHS.places}/`)) {
      const id = decodeURIComponent(pathname.slice(API_PATHS.places.length + 1));
      return await handlePlace(request, env, url, id);
    }
    if (pathname === API_PATHS.filters) {
      return jsonResponse(vocabulary(await loadIndex(request, env)), 200, CACHE);
    }
    return errorResponse(404, { error: `${pathname} はありません。${API_PATHS.openapi} に使い方があります` });
  } catch (e) {
    if (e instanceof IndexUnavailableError) return unavailable();
    throw e;
  }
};
