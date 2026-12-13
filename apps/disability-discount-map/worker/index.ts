import { redirectToCanonical } from '../src/seo/url.ts';
import { type CommentsEnv, handleComments } from './comments.ts';
import { type EventsEnv, handleEvents } from './events.ts';
import { handlePlaces, type PlacesEnv } from './places.ts';

export { CommentStore } from './comment-store.ts';

type Env =
  & CommentsEnv
  & PlacesEnv
  & EventsEnv
  & Readonly<{
    ASSETS: Readonly<{ fetch: (request: Request) => Promise<Response> }>;
  }>;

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
  if (pathname === '/api/events') return handleEvents(request, env);
  if (pathname.startsWith('/api/')) {
    return new Response('Not Found', { status: 404 });
  }
  return env.ASSETS.fetch(request);
};

export default {
  fetch: handleRequest,
};
