import { type ExecutionContextLike, handlePlaces } from './places.ts';
import { handleSubmissions, type SubmissionsEnv } from './submissions.ts';

export { SubmissionStore } from './submission-store.ts';

type Env =
  & SubmissionsEnv
  & Readonly<{
    ASSETS: Readonly<{ fetch: (request: Request) => Promise<Response> }>;
  }>;

export const handleRequest = async (request: Request, env: Env, ctx: ExecutionContextLike): Promise<Response> => {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/places') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    return handlePlaces(request, ctx);
  }
  if (pathname === '/api/submissions' || pathname.startsWith('/api/submissions/')) {
    return handleSubmissions(request, env);
  }
  if (pathname.startsWith('/api/')) {
    return new Response('Not Found', { status: 404 });
  }
  return env.ASSETS.fetch(request);
};

export default {
  fetch: handleRequest,
};
