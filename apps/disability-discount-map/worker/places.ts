type Assets = Readonly<{ fetch: (request: Request) => Promise<Response> }>;

export type PlacesEnv = Readonly<{ ASSETS: Assets }>;

/**
 * 場所のデータを返す。データは GitHub Actions が毎日、日本全体の OSM のデータから作り（scripts/build-places.ts）、
 * 静的ファイル（/places.json）としてデプロイしている。
 * 作れていないとき（手元で作っていないときなど）は、リポジトリに置いた予備（/places.snapshot.json）を返す
 */
export const handlePlaces = async (request: Request, env: PlacesEnv): Promise<Response> => {
  const asset = (path: string) => env.ASSETS.fetch(new Request(new URL(path, request.url)));
  let res = await asset('/places.json');
  // SPA の設定で、無いファイルには index.html が返ることがあるので、JSON かどうかも見る
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) res = await asset('/places.snapshot.json');
  if (!res.ok) {
    return new Response(JSON.stringify({ error: '準備中です' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  return new Response(request.method === 'HEAD' ? null : res.body, {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600' },
  });
};
