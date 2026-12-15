import { existsSync, readFileSync } from 'node:fs';

import { PlaceIndex } from '../src/api/place-index.ts';
import { PlacesResponseSchema } from '../src/domain/place.ts';

/**
 * ビルド時に使う場所のデータ。GitHub Actions がビルドの前に作る public/places.json を読み、
 * 無ければ（手元のビルドなど）予備のスナップショットを読む
 */
const readPlaces = () => {
  const built = new URL('../public/places.json', import.meta.url);
  const path = existsSync(built) ? built : new URL('../public/places.snapshot.json', import.meta.url);
  return PlacesResponseSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
};

let cached: PlaceIndex | undefined;

/** 場所のデータから作った索引。API と静的なページで同じものを使う */
export const placeIndex = (): PlaceIndex => (cached ??= PlaceIndex.build(readPlaces()));
