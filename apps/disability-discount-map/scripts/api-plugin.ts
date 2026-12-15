import { existsSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

import { openApiDocument } from '../src/api/openapi.ts';
import { API_PATHS } from '../src/api/paths.ts';
import { PlaceIndex } from '../src/api/place-index.ts';
import { PlacesResponseSchema } from '../src/domain/place.ts';

/**
 * LLM 向けの API（worker/llm-api.ts）が読む索引と、OpenAPI の定義を書き出す。
 * 索引は、GitHub Actions がビルドの前に作る public/places.json から作る。無ければ予備のスナップショットから作る
 */
const readPlaces = () => {
  const built = new URL('../public/places.json', import.meta.url);
  const path = existsSync(built) ? built : new URL('../public/places.snapshot.json', import.meta.url);
  return PlacesResponseSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
};

const files = (): Readonly<Record<string, () => string>> => ({
  [API_PATHS.placeIndex]: () => JSON.stringify(PlaceIndex.build(readPlaces())),
  [API_PATHS.openapi]: () => `${JSON.stringify(openApiDocument(), null, 2)}\n`,
});

export const apiPlugin = (): Plugin => ({
  name: 'disability-discount-map-api',
  generateBundle() {
    for (const [path, source] of Object.entries(files())) {
      this.emitFile({ type: 'asset', fileName: path.slice(1), source: source() });
    }
  },
  // pnpm dev でも同じファイルを見られるようにする
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const source = files()[(req.url ?? '').split('?')[0] ?? ''];
      if (source === undefined) return next();
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(source());
    });
  },
});
