/** 正式な URL。検索エンジンにはこちらだけを見せる */
export const SITE_URL = 'https://disability.kosui.me';

/** 移る前の URL。来たリクエストは SITE_URL へ恒久的に転送する */
export const LEGACY_HOST = 'disability-discount-map.kosui.workers.dev';

/**
 * 移る前のホストへのリクエストなら、正式な URL へのリダイレクトを返す。
 * GET・HEAD は 301、それ以外は本文とメソッドを保つよう 308 にする。
 * プレビュー用の URL（<version>-disability-discount-map.kosui.workers.dev）や手元の開発は転送しない。
 */
export const redirectToCanonical = (request: Request): Response | undefined => {
  const url = new URL(request.url);
  if (url.hostname !== LEGACY_HOST) return undefined;
  const location = new URL(`${url.pathname}${url.search}`, SITE_URL).href;
  const status = request.method === 'GET' || request.method === 'HEAD' ? 301 : 308;
  return new Response(null, { status, headers: { location } });
};
