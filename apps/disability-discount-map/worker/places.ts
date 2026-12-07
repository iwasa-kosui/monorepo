import { PLACE_AREAS } from '../src/data/place-areas.ts';
import { PLACE_PHOTOS } from '../src/data/place-photos.ts';
import { buildOverpassQuery, incompleteReason, OVERPASS_ENDPOINTS } from '../src/domain/overpass.ts';
import { Place, type PlacesResponse } from '../src/domain/place.ts';
import { RULES } from '../src/domain/rules.ts';

export const fetchFromOverpass = async (): Promise<PlacesResponse> => {
  const query = buildOverpassQuery();
  const errors: string[] = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'user-agent': 'disability-discount-map/1.0',
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) {
        errors.push(`${endpoint}: HTTP ${res.status}`);
        continue;
      }
      const text = await res.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        errors.push(`${endpoint}: not JSON`);
        continue;
      }
      const incomplete = incompleteReason(json);
      if (incomplete !== undefined) {
        errors.push(`${endpoint}: incomplete (${incomplete})`);
        continue;
      }
      const places = Place.withPhotos(
        Place.withAreas(Place.fromOverpassResponse(json, RULES), PLACE_AREAS, RULES),
        PLACE_PHOTOS,
      );
      if (places.length === 0) {
        errors.push(`${endpoint}: empty`);
        continue;
      }
      return { fetchedAt: new Date().toISOString(), places };
    } catch (e) {
      errors.push(`${endpoint}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(errors.join('; '));
};

type PlacesNamespace = Readonly<{
  idFromName: (name: string) => unknown;
  get: (id: never) => Readonly<{ fetch: (request: Request) => Promise<Response> }>;
}>;

export type PlacesEnv = Readonly<{ PLACES?: PlacesNamespace }>;

/** 場所のデータは PlacesStore（Durable Object）に置いてあるものを返す */
export const handlePlaces = async (request: Request, env: PlacesEnv): Promise<Response> => {
  const ns = env.PLACES;
  if (!ns) {
    return new Response(JSON.stringify({ error: '準備中です' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  const res = await ns.get(ns.idFromName('global') as never).fetch(new Request('https://places/places'));
  const out = new Response(request.method === 'HEAD' ? null : res.body, res);
  out.headers.set('cache-control', res.ok ? 'public, max-age=600' : 'no-store');
  return out;
};
