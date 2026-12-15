import { markdownPathFor, prefersMarkdown } from '../src/seo/negotiation.ts';
import { redirectToCanonical } from '../src/seo/url.ts';
import { type CommentsEnv, handleComments } from './comments.ts';
import { handleLlmApi } from './llm-api.ts';
import { handlePlaces, type PlacesEnv } from './places.ts';

export { CommentStore } from './comment-store.ts';

type Env =
  & CommentsEnv
  & PlacesEnv
  & Readonly<{
    ASSETS: Readonly<{ fetch: (request: Request) => Promise<Response> }>;
  }>;

/** Accept で Markdown を求められたら、そのページの Markdown 版を返す（src/seo/negotiation.ts） */
const markdownFor = async (request: Request, env: Env, pathname: string): Promise<Response | undefined> => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  const path = markdownPathFor(pathname);
  if (path === undefined || !prefersMarkdown(request.headers.get('accept'))) return undefined;
  const res = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
  // SPA の設定で、無いファイルには index.html が返ることがある
  if (!res.ok || (res.headers.get('content-type') ?? '').includes('html')) return undefined;
  return new Response(request.method === 'HEAD' ? null : res.body, {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      vary: 'Accept',
      link: `<${new URL(pathname, request.url).href}>; rel="canonical"`,
    },
  });
};

export const handleRequest = async (request: Request, env: Env): Promise<Response> => {
  const redirect = redirectToCanonical(request);
  if (redirect) return redirect;
  const { pathname } = new URL(request.url);
  if (pathname === '/api/places') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    return handlePlaces(request, env);
  }
  if (pathname === '/api/comments' || pathname.startsWith('/api/comments/')) {
    return handleComments(request, env);
  }
  const llm = await handleLlmApi(request, env);
  if (llm) return llm;
  if (pathname.startsWith('/api/')) {
    return new Response('Not Found', { status: 404 });
  }
  const markdown = await markdownFor(request, env, pathname);
  if (markdown) return markdown;
  return env.ASSETS.fetch(request);
};

export default {
  fetch: handleRequest,
};
