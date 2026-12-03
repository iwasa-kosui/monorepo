import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import {
  type IoriPlugin,
  type PluginCore,
  PluginCoreError,
  type PluginDb,
  PluginDbError,
  type PluginFetch,
  PluginFetchError,
  type PluginFetchErrorReason,
  type PluginLogger,
  type PluginPost,
  type PluginRouteContext,
  type PluginSecrets,
  type PluginSettings,
  type PluginTimelineItem,
} from '@iwasa-kosui/iori-plugin-api';
import { drizzle } from 'drizzle-orm/d1';

import { createD1ActorResolverById } from '../adaptor/d1/actor/actorResolverById.ts';
import { createD1ActorsResolverByFollowerId } from '../adaptor/d1/actor/actorsResolverByFollowerId.ts';
import { createD1MutedOrBlockedActorIdsResolverByUserId } from '../adaptor/d1/block/mutedOrBlockedActorIdsResolverByUserId.ts';
import { createD1Db } from '../adaptor/d1/client.ts';
import { createD1PostsWithAuthorResolverByPostIds } from '../adaptor/d1/post/postWithAuthorBatch.ts';
import { createD1ThreadResolver } from '../adaptor/d1/post/threadResolver.ts';
import { createD1TimelineItemsResolverByActorIds } from '../adaptor/d1/timeline/timelineItemsResolverByActorIds.ts';
import { type SafeFetcher, type SafeFetchErrorReason, safeFetchUserAgent } from '../adaptor/http/safeFetch.ts';
import { ActorId } from '../domain/actor/actorId.ts';
import { Post, type PostWithAuthor } from '../domain/post/post.ts';
import { PostId } from '../domain/post/postId.ts';

export const PLUGIN_FETCH_LIMITS = {
  timeoutMs: 10 * 1000,
  maxBytes: 2 * 1024 * 1024,
  maxRedirects: 3,
  maxCalls: 50,
} as const;

export const PLUGIN_DB_LIMITS = {
  maxStatements: 200,
} as const;

export const PLUGIN_CORE_LIMITS = {
  maxCalls: 50,
  maxPostIds: 40,
  maxTimelineLimit: 40,
  defaultTimelineLimit: 20,
} as const;

const NULL_BODY_STATUSES: ReadonlySet<number> = new Set([101, 204, 205, 304]);

export type PluginContextDeps = Readonly<{
  fetcher: SafeFetcher;
  origin: string;
  db: D1Database;
}>;

export type PluginBaseContext = PluginRouteContext;

export type PluginContextInput = Readonly<{
  plugin: IoriPlugin;
  actor?: Readonly<{ id: string; username: string }> | undefined;
  settings: PluginSettings;
  secrets: PluginSecrets;
  log: PluginLogger;
}>;

export type PluginContextFactory = (input: PluginContextInput) => PluginBaseContext;

const normalizedHost = (hostname: string): string => hostname.toLowerCase().replace(/\.$/, '');

const originHostOf = (origin: string): string | undefined => {
  try {
    return normalizedHost(new URL(origin).hostname);
  } catch {
    return undefined;
  }
};

export const pluginFetchBlockedReason = (url: URL, originHost: string | undefined): string | undefined => {
  if (url.username !== '' || url.password !== '') return 'credentials in the URL are not allowed';
  const host = normalizedHost(url.hostname);
  if (host === 'workers.dev' || host.endsWith('.workers.dev')) return 'workers.dev is not allowed';
  if (originHost === undefined) return undefined;
  if (host === originHost || host.endsWith(`.${originHost}`)) return 'the instance itself is not allowed';
  return undefined;
};

const fetchErrorReasonOf = (reason: SafeFetchErrorReason): PluginFetchErrorReason =>
  reason === 'http_status' || reason === 'unsupported_content_type' ? 'network' : reason;

const withoutUserAgent = (headers: Readonly<Record<string, string>> | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(headers ?? {}).filter(([name]) => name.toLowerCase() !== 'user-agent'));

const createPluginFetch = (deps: PluginContextDeps, plugin: IoriPlugin): PluginFetch => {
  const declared = plugin.capabilities?.includes('fetch') === true;
  const userAgent = `${safeFetchUserAgent(deps.origin)} plugin/${plugin.id}`;
  const originHost = originHostOf(deps.origin);
  let calls = 0;
  return async (url, init) => {
    if (!declared) {
      throw new PluginFetchError(
        'capability_missing',
        'The plugin must declare the "fetch" capability to use ctx.fetch.',
      );
    }
    calls += 1;
    if (calls > PLUGIN_FETCH_LIMITS.maxCalls) {
      throw new PluginFetchError(
        'limit_exceeded',
        `ctx.fetch can be called up to ${PLUGIN_FETCH_LIMITS.maxCalls} times per invocation.`,
      );
    }
    const fetched = await deps.fetcher.fetchResponse(String(url), {
      timeoutMs: PLUGIN_FETCH_LIMITS.timeoutMs,
      maxBytes: PLUGIN_FETCH_LIMITS.maxBytes,
      maxRedirects: PLUGIN_FETCH_LIMITS.maxRedirects,
      method: init?.method ?? 'GET',
      headers: { ...withoutUserAgent(init?.headers), 'User-Agent': userAgent },
      ...(init?.body === undefined ? {} : { body: init.body }),
      rejectUrl: (target) => pluginFetchBlockedReason(target, originHost),
    });
    if (!fetched.ok) throw new PluginFetchError(fetchErrorReasonOf(fetched.err.reason), fetched.err.message);
    const { status, statusText, headers, bytes } = fetched.val;
    if (status < 200 || status > 599) {
      throw new PluginFetchError('network', `The response has an unsupported status ${status}.`);
    }
    return new Response(NULL_BODY_STATUSES.has(status) ? null : bytes, { status, statusText, headers });
  };
};

const createPluginD1Client = (db: D1Database): D1Database => {
  const originals = new WeakMap<object, D1PreparedStatement>();
  let statements = 0;

  const count = (additional: number): void => {
    if (statements + additional > PLUGIN_DB_LIMITS.maxStatements) {
      throw new PluginDbError(
        'limit_exceeded',
        `ctx.db can run up to ${PLUGIN_DB_LIMITS.maxStatements} statements per invocation.`,
      );
    }
    statements += additional;
  };

  const wrapStatement = (original: D1PreparedStatement): D1PreparedStatement => {
    const wrapped = {
      bind: (...values: unknown[]) => wrapStatement(original.bind(...values)),
      first: async (...args: unknown[]) => {
        count(1);
        return Reflect.apply(original.first, original, args) as unknown;
      },
      all: async () => {
        count(1);
        return original.all();
      },
      run: async () => {
        count(1);
        return original.run();
      },
      raw: async (...args: unknown[]) => {
        count(1);
        return Reflect.apply(original.raw, original, args) as unknown;
      },
    } as unknown as D1PreparedStatement;
    originals.set(wrapped, original);
    return wrapped;
  };

  const unsupported = (name: string) => (): never => {
    throw new PluginDbError('unsupported_operation', `ctx.db does not support ${name}.`);
  };
  const unsupportedAsync = (name: string) => async () => {
    unsupported(name)();
  };

  return new Proxy(db, {
    get: (target, key) => {
      if (key === 'prepare') return (query: string) => wrapStatement(target.prepare(query));
      if (key === 'batch') {
        return async (batched: ReadonlyArray<D1PreparedStatement>) => {
          count(batched.length);
          return target.batch(batched.map((statement) => originals.get(statement) ?? statement));
        };
      }
      if (key === 'exec' || key === 'dump') return unsupportedAsync(String(key));
      if (key === 'withSession') return unsupported(String(key));
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
};

const createPluginDb = (deps: PluginContextDeps, plugin: IoriPlugin): PluginDb => {
  if (plugin.capabilities?.includes('db') !== true) {
    return new Proxy({}, {
      get: () => {
        throw new PluginDbError(
          'capability_missing',
          'The plugin must declare the "db" capability to use ctx.db.',
        );
      },
    }) as PluginDb;
  }
  return drizzle(createPluginD1Client(deps.db), { schema: plugin.schema ?? {} }) as unknown as PluginDb;
};

const isoOf = (instant: number | null | undefined): string | null =>
  instant === null || instant === undefined ? null : new Date(instant).toISOString();

export const toPluginPost = (origin: string, post: PostWithAuthor): PluginPost => ({
  id: post.postId,
  actorId: post.actorId,
  uri: post.type === 'remote' ? post.uri : `${origin}/users/${post.username}/posts/${post.postId}`,
  url: post.type === 'remote' ? post.url ?? null : null,
  content: post.content,
  visibility: post.visibility,
  summary: post.summary,
  sensitive: post.sensitive,
  createdAt: new Date(post.createdAt).toISOString(),
  editedAt: isoOf(post.editedAt),
  inReplyToUri: post.inReplyToUri,
  author: { actorId: post.actorId, username: post.username, uri: post.authorUri, acct: post.authorAcct },
  images: post.images.map(({ url, altText, mediaType }) => ({ url, altText, mediaType: mediaType ?? null })),
  likeCount: post.likeCount,
  repostCount: post.repostCount,
});

const createPluginCore = (deps: PluginContextDeps, input: PluginContextInput): PluginCore => {
  if (input.plugin.capabilities?.includes('core.read') !== true) {
    return new Proxy({}, {
      get: () => {
        throw new PluginCoreError(
          'capability_missing',
          'The plugin must declare the "core.read" capability to use ctx.core.',
        );
      },
    }) as PluginCore;
  }
  const db = createD1Db(deps.db);
  const postsResolver = createD1PostsWithAuthorResolverByPostIds(db);
  const threadResolver = createD1ThreadResolver(db, deps.origin);
  const timelineResolver = createD1TimelineItemsResolverByActorIds(db);
  const followingResolver = createD1ActorsResolverByFollowerId(db);
  const actorResolver = createD1ActorResolverById(db);
  const mutedResolver = createD1MutedOrBlockedActorIdsResolverByUserId(db);
  const viewerActorId = input.plugin.scope === 'actor' && input.actor !== undefined
    ? ActorId.orThrow(input.actor.id)
    : undefined;
  const isVisible = (post: PostWithAuthor): boolean => viewerActorId !== undefined || Post.isVisibleToAnonymous(post);
  const publicPostOf = (post: PostWithAuthor): PluginPost => toPluginPost(deps.origin, post);
  const mutedActorIdsOf = async (actorId: ActorId): Promise<ReadonlyArray<ActorId>> => {
    const viewer = (await actorResolver.resolve(actorId)).val;
    return viewer?.type === 'local' ? (await mutedResolver.resolve(viewer.userId)).val : [];
  };
  let calls = 0;
  const countCall = (): void => {
    calls += 1;
    if (calls > PLUGIN_CORE_LIMITS.maxCalls) {
      throw new PluginCoreError(
        'limit_exceeded',
        `ctx.core can be called up to ${PLUGIN_CORE_LIMITS.maxCalls} times per invocation.`,
      );
    }
  };
  return {
    getPosts: async (postIds) => {
      countCall();
      if (postIds.length > PLUGIN_CORE_LIMITS.maxPostIds) {
        throw new PluginCoreError(
          'limit_exceeded',
          `ctx.core.getPosts accepts up to ${PLUGIN_CORE_LIMITS.maxPostIds} post IDs.`,
        );
      }
      const parsedIds = postIds.flatMap((postId) => {
        const parsed = PostId.parse(postId);
        return parsed.ok ? [parsed.val] : [];
      });
      const resolved = await postsResolver.resolve({
        postIds: parsedIds,
        currentActorId: viewerActorId,
        onlyVisibleToViewer: viewerActorId !== undefined,
      });
      return parsedIds.flatMap((postId) => {
        const post = resolved.val.get(postId);
        return post !== undefined && isVisible(post) ? [publicPostOf(post)] : [];
      });
    },
    getThread: async (postId) => {
      countCall();
      const parsed = PostId.parse(postId);
      const empty = { post: null, ancestors: [], descendants: [] };
      if (!parsed.ok) return empty;
      const [thread, mutedActorIds] = await Promise.all([
        threadResolver.resolve({
          postId: parsed.val,
          currentActorId: viewerActorId,
          onlyVisibleToViewer: viewerActorId !== undefined,
        }),
        viewerActorId === undefined ? [] : mutedActorIdsOf(viewerActorId),
      ]);
      const { currentPost, ancestors, descendants } = thread.val;
      if (currentPost === null || !isVisible(currentPost)) return empty;
      const muted = new Set<ActorId>(mutedActorIds);
      const shown = (post: PostWithAuthor): boolean => isVisible(post) && !muted.has(post.actorId);
      return {
        post: publicPostOf(currentPost),
        ancestors: ancestors.filter(shown).map(publicPostOf),
        descendants: descendants.filter(shown).map(publicPostOf),
      };
    },
    getHomeTimeline: async (options) => {
      countCall();
      if (viewerActorId === undefined) {
        throw new PluginCoreError('actor_required', 'ctx.core.getHomeTimeline requires an actor.');
      }
      const requested = options?.limit;
      const limit = Math.min(
        Math.max(
          Math.trunc(
            typeof requested === 'number' && Number.isFinite(requested)
              ? requested
              : PLUGIN_CORE_LIMITS.defaultTimelineLimit,
          ),
          1,
        ),
        PLUGIN_CORE_LIMITS.maxTimelineLimit,
      );
      const [mutedActorIds, followingResult] = await Promise.all([
        mutedActorIdsOf(viewerActorId),
        followingResolver.resolve(viewerActorId),
      ]);
      const muted = new Set<ActorId>(mutedActorIds);
      const following = followingResult.val;
      const items = (await timelineResolver.resolve({
        actorIds: [viewerActorId, ...following.map((actor) => actor.id)].filter((id) => !muted.has(id)),
        currentActorId: viewerActorId,
        createdAt: undefined,
        mutedActorIds,
        page: { limit, olderThanId: options?.olderThan, newerThanId: undefined, order: 'newestFirst' },
        onlyVisibleToViewer: true,
      })).val;
      return items.map((item): PluginTimelineItem =>
        item.type === 'repost'
          ? {
            type: 'repost',
            cursor: item.repostId,
            post: publicPostOf(item.post),
            repostedBy: {
              actorId: item.repostedBy.actorId,
              username: item.repostedBy.username ?? null,
              uri: item.repostedBy.uri,
              acct: item.repostedBy.acct,
            },
          }
          : { type: 'post', cursor: item.post.postId, post: publicPostOf(item.post) }
      );
    },
  };
};

export const createPluginContextFactory = (deps: PluginContextDeps): PluginContextFactory => (input) => ({
  plugin: { id: input.plugin.id },
  ...(input.actor === undefined ? {} : { actor: input.actor }),
  settings: input.settings,
  secrets: input.secrets,
  log: input.log,
  fetch: createPluginFetch(deps, input.plugin),
  db: createPluginDb(deps, input.plugin),
  core: createPluginCore(deps, input),
});
