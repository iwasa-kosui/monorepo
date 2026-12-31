import type { Env } from './env.ts';

export { CmsObject } from './cms-object.ts';

const SERVER_PATH = /^\/(?:api|auth|setup)(?:\/|$)/;

export default {
  // 使う人は 1 人なので、状態は 1 つの Durable Object にまとめる
  fetch: (request, env) =>
    SERVER_PATH.test(new URL(request.url).pathname)
      ? env.CMS.get(env.CMS.idFromName('main')).fetch(request)
      : env.ASSETS.fetch(request),
} satisfies ExportedHandler<Env>;
