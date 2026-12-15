/** LLM 向けの API のパス。llms.txt・OpenAPI・Worker で同じものを使う */
export const API_PATHS = {
  /** 場所の検索（REST） */
  places: '/api/v1/places',
  /** 絞り込みに使える値 */
  filters: '/api/v1/filters',
  /** MCP（Streamable HTTP） */
  mcp: '/mcp',
  /** OpenAPI の定義 */
  openapi: '/openapi.json',
  /** ビルド時に作る、API が読む索引（src/api/place-index.ts） */
  placeIndex: '/data/place-index.json',
} as const;
