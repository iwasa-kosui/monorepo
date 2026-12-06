import { PLACE_AREAS } from '../src/data/place-areas.ts';
import { buildOverpassQuery, OVERPASS_ENDPOINTS } from '../src/domain/overpass.ts';
import { Place, type PlacesResponse } from '../src/domain/place.ts';
import { RULES } from '../src/domain/rules.ts';

export type ExecutionContextLike = Readonly<{
  waitUntil: (promise: Promise<unknown>) => void;
}>;

/** この時間を過ぎたら Overpass から取り直す */
const FRESH_MS = 6 * 60 * 60 * 1000;
/** 取り直しに失敗したときに古いデータを返してよい期間（秒） */
const STALE_TTL_SEC = 30 * 24 * 60 * 60;
const FETCHED_AT_HEADER = 'x-fetched-at';

const edgeCache = (): Cache => (caches as unknown as { default: Cache }).default;

const fetchFromOverpass = async (): Promise<PlacesResponse> => {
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
      const places = Place.withAreas(Place.fromOverpassResponse(json, RULES), PLACE_AREAS);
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

const toResponse = (body: PlacesResponse): Response =>
  new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${STALE_TTL_SEC}`,
      [FETCHED_AT_HEADER]: body.fetchedAt,
    },
  });

const forClient = (res: Response): Response => {
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'public, max-age=600');
  return out;
};

export const handlePlaces = async (request: Request, ctx: ExecutionContextLike): Promise<Response> => {
  const cache = edgeCache();
  const cacheKey = new Request(new URL('/api/places?v=5', request.url).toString());
  const cached = await cache.match(cacheKey);
  const fetchedAt = Date.parse(cached?.headers.get(FETCHED_AT_HEADER) ?? '');
  const isFresh = cached !== undefined && Number.isFinite(fetchedAt) && Date.now() - fetchedAt < FRESH_MS;

  if (cached && isFresh) return forClient(cached);

  if (cached) {
    // 古いデータをすぐ返し、裏で取り直す
    ctx.waitUntil(
      fetchFromOverpass()
        .then((body) => cache.put(cacheKey, toResponse(body)))
        .catch((e: unknown) => console.error('refresh failed', e)),
    );
    return forClient(cached);
  }

  try {
    const body = await fetchFromOverpass();
    const res = toResponse(body);
    ctx.waitUntil(cache.put(cacheKey, res.clone()));
    return forClient(res);
  } catch (e) {
    console.error('fetch failed', e);
    return new Response(JSON.stringify({ error: 'OpenStreetMap のデータを取得できませんでした' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
};
