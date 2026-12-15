import { describe, expect, it } from 'vitest';

import { openApiDocument } from './openapi.ts';

describe('openApiDocument', () => {
  const doc = JSON.parse(JSON.stringify(openApiDocument())) as {
    openapi: string;
    servers: { url: string }[];
    paths: Record<string, { get: { operationId: string; parameters?: { name: string }[] } }>;
    components: { schemas: Record<string, unknown> };
  };

  it('検索・1 件・絞り込みの値の 3 つの操作を載せる', () => {
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.servers[0]?.url).toBe('https://disability.kosui.me');
    expect(Object.values(doc.paths).map((p) => p.get.operationId)).toEqual(['searchPlaces', 'getPlace', 'listFilters']);
  });

  it('検索のパラメーターを検索の条件のスキーマから作る', () => {
    const names = doc.paths['/api/v1/places']?.get.parameters?.map((p) => p.name);
    expect(names).toEqual(
      expect.arrayContaining(['q', 'lat', 'lon', 'radius_km', 'genre', 'category', 'prefecture', 'conditions', 'near']),
    );
  });

  it('参照するスキーマがすべてある', () => {
    const refs = [...JSON.stringify(doc).matchAll(/"#\/components\/schemas\/(\w+)"/g)].map((m) => m[1]!);
    for (const ref of refs) expect(doc.components.schemas[ref]).toBeDefined();
  });
});
