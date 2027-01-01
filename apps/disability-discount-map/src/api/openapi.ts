import { z } from 'zod';

import { SITE_DESCRIPTION, SITE_NAME } from '../seo/site.ts';
import { SITE_URL } from '../seo/url.ts';
import { API_PATHS, EXAMPLE_PLACE_ID } from './paths.ts';
import { PlaceQuerySchema } from './place-query.ts';
import { ApiErrorSchema, ApiFiltersSchema, ApiPlaceSchema, ApiSearchResponseSchema } from './schema.ts';

const jsonSchema = (schema: z.ZodType, io: 'input' | 'output'): Record<string, unknown> => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema, { io }) as Record<string, unknown>;
  return rest;
};

type Property = Readonly<{ description?: string } & Record<string, unknown>>;

/** 検索の条件のスキーマから、URL の検索パラメーターの定義を作る */
const queryParameters = (): unknown[] => {
  const properties = (jsonSchema(PlaceQuerySchema, 'input')['properties'] ?? {}) as Record<string, Property>;
  return Object.entries(properties).map(([name, { description, ...schema }]) => ({
    name,
    in: 'query',
    required: false,
    description: schema['type'] === 'array' ? `${description ?? ''}。カンマで区切る` : description,
    schema,
    ...(schema['type'] === 'array' ? { style: 'form', explode: false } : {}),
  }));
};

const json = (ref: string) => ({ 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } });
const markdown = { 'text/markdown': { schema: { type: 'string' } } };
const errorResponse = (description: string) => ({ description, content: json('Error') });

const FORMAT_PARAMETER = {
  name: 'format',
  in: 'query',
  required: false,
  description: 'json（既定）か markdown。markdown は LLM の文脈に入れやすい短い文章で返す',
  schema: { type: 'string', enum: ['json', 'markdown'], default: 'json' },
};

/** LLM 向けの API の OpenAPI 3.1 の定義（/openapi.json） */
export const openApiDocument = (): unknown => ({
  openapi: '3.1.0',
  info: {
    title: `${SITE_NAME} API`,
    version: '1.0.0',
    description:
      `${SITE_DESCRIPTION}\n\n日本国内で障害者手帳を見せると割引・無料になる施設を、キーワード・位置・ジャンル・条件で探す読み取り専用の API です。認証は要りません。料金や制度は変わることがあるため、利用者には source_url の公式ページで確かめるよう伝えてください。MCP のクライアントからは ${
        new URL(API_PATHS.mcp, SITE_URL).href
      }（Streamable HTTP）でも使えます。`,
    contact: { name: 'kosui', url: 'https://kosui.me/' },
  },
  servers: [{ url: SITE_URL }],
  paths: {
    [API_PATHS.places]: {
      get: {
        operationId: 'searchPlaces',
        summary: '障害者割引のある場所を探す',
        description:
          'キーワード（施設名・地名・種類・条件）、緯度経度と半径、ジャンル・種類・都道府県・条件で絞り込む。緯度経度があれば近い順、無ければキーワードに当たりのよい順に並ぶ。',
        parameters: [
          ...queryParameters(),
          {
            name: 'near',
            in: 'query',
            required: false,
            description: '「緯度,経度」。lat・lon の代わりに書ける',
            schema: { type: 'string', example: '35.7148,139.7731' },
          },
          FORMAT_PARAMETER,
        ],
        responses: {
          200: { description: '当たった場所', content: { ...json('SearchResponse'), ...markdown } },
          400: errorResponse('条件が正しくない'),
          503: errorResponse('データの準備中'),
        },
      },
    },
    [`${API_PATHS.places}/{id}`]: {
      get: {
        operationId: 'getPlace',
        summary: '場所 1 件の詳細',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: `場所の id（例: ${EXAMPLE_PLACE_ID}）。/ を含むので、そのまま書くか %2F にする`,
            schema: { type: 'string' },
          },
          FORMAT_PARAMETER,
        ],
        responses: {
          200: { description: '場所', content: { ...json('Place'), ...markdown } },
          404: errorResponse('その id の場所が無い'),
        },
      },
    },
    [API_PATHS.filters]: {
      get: {
        operationId: 'listFilters',
        summary: '絞り込みに使える値',
        description: 'genre・category・conditions・prefecture に使える id と名前、それぞれの件数。',
        responses: { 200: { description: '値の一覧', content: json('Filters') } },
      },
    },
  },
  components: {
    schemas: {
      SearchResponse: jsonSchema(ApiSearchResponseSchema, 'output'),
      Place: jsonSchema(ApiPlaceSchema, 'output'),
      Filters: jsonSchema(ApiFiltersSchema, 'output'),
      Error: jsonSchema(ApiErrorSchema, 'output'),
    },
  },
});
