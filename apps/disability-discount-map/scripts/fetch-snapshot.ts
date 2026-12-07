// API が使えないときの予備として、public/places.snapshot.json を作り直す。
// 使い方: pnpm snapshot
import { writeFileSync } from 'node:fs';

import { PLACE_AREAS } from '../src/data/place-areas.ts';
import { PLACE_PHOTOS } from '../src/data/place-photos.ts';
import { buildOverpassQuery, incompleteReason, OVERPASS_ENDPOINTS } from '../src/domain/overpass.ts';
import { Place } from '../src/domain/place.ts';
import { RULES } from '../src/domain/rules.ts';

const query = buildOverpassQuery();
for (const endpoint of OVERPASS_ENDPOINTS) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'disability-discount-map/1.0' },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(180_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: unknown = await res.json();
    const incomplete = incompleteReason(json);
    if (incomplete !== undefined) throw new Error(`incomplete: ${incomplete}`);
    const places = Place.withPhotos(
      Place.withAreas(Place.fromOverpassResponse(json, RULES), PLACE_AREAS, RULES),
      PLACE_PHOTOS,
    );
    if (places.length === 0) throw new Error('empty');
    const out = new URL('../public/places.snapshot.json', import.meta.url);
    writeFileSync(out, JSON.stringify({ fetchedAt: new Date().toISOString(), places }) + '\n');
    console.log(`wrote ${places.length} places from ${endpoint}`);
    process.exit(0);
  } catch (e) {
    console.error(`${endpoint}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
process.exit(1);
