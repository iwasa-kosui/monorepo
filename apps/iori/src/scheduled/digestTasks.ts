import { Result } from '@iwasa-kosui/result';

import { createD1Db, type IoriD1Db } from '../adaptor/d1/client.ts';
import { createD1DigestCreatedStore } from '../adaptor/d1/digest/digestCreatedStore.ts';
import { createD1DigestExpiredStore } from '../adaptor/d1/digest/digestExpiredStore.ts';
import { createD1DigestHeadersResolverByDigestDateBefore } from '../adaptor/d1/digest/digestHeadersResolverByDigestDateBefore.ts';
import { createD1DigestHeadersResolverByUserIdAndDigestDate } from '../adaptor/d1/digest/digestHeadersResolverByUserIdAndDigestDate.ts';
import { createD1DigestItemUrlsResolverByUserId } from '../adaptor/d1/digest/digestItemUrlsResolverByUserId.ts';
import { createD1DigestsResolverByXPostsCreatedBefore } from '../adaptor/d1/digest/digestsResolverByXPostsCreatedBefore.ts';
import { createD1DigestXPostsRemovedStore } from '../adaptor/d1/digest/digestXPostsRemovedStore.ts';
import { createD1LatestDigestHeaderResolverByUserId } from '../adaptor/d1/digest/latestDigestHeaderResolverByUserId.ts';
import { createD1DigestRequestUsageRecorder } from '../adaptor/d1/digestRequest/digestRequestUsageRecorder.ts';
import { createD1DigestSubscriptionResolverByUserId } from '../adaptor/d1/digestSubscription/digestSubscriptionResolverByUserId.ts';
import { createD1DigestSubscriptionsResolverByEnabled } from '../adaptor/d1/digestSubscription/digestSubscriptionsResolverByEnabled.ts';
import { createD1DigestTopicEmbeddedStore } from '../adaptor/d1/digestTopic/digestTopicEmbeddedStore.ts';
import { createD1DigestTopicsResolverByUserId } from '../adaptor/d1/digestTopic/digestTopicsResolverByUserId.ts';
import { createD1HatenaTrendsResolverByFetchedSince } from '../adaptor/d1/feedEntry/hatenaTrendsResolverByFetchedSince.ts';
import { createD1RadarFeedEntriesResolverByFetchedSince } from '../adaptor/d1/feedEntry/radarFeedEntriesResolverByFetchedSince.ts';
import { createD1InstanceSettingsResolver } from '../adaptor/d1/instanceSettings/instanceSettingsResolver.ts';
import { createD1TimelineLinkTrendsResolverByUserId } from '../adaptor/d1/linkPreview/timelineLinkTrendsResolverByUserId.ts';
import { createD1InterestVectorsResolverByUserId } from '../adaptor/d1/recommendation/interestVectorsResolverByUserId.ts';
import { createD1RecommendableArticlesResolverByFetchedSince } from '../adaptor/d1/recommendation/recommendableArticlesResolverByFetchedSince.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { createWorkersAiEmbedder } from '../adaptor/workersAi/workersAiEmbedder.ts';
import type { WorkersAiRunner } from '../adaptor/workersAi/workersAiRunner.ts';
import { createWorkersAiTextGenerator } from '../adaptor/workersAi/workersAiTextGenerator.ts';
import { AI_AGENT_BOT_USERNAME } from '../domain/aiAgentBot/aiAgentBot.ts';
import type { DigestDmSender } from '../domain/digest/digest.ts';
import { DigestSubscription } from '../domain/digestSubscription/digestSubscription.ts';
import { Instant } from '../domain/instant/instant.ts';
import type { PostId } from '../domain/post/postId.ts';
import { Username } from '../domain/user/username.ts';
import { AI_AGENT_BOT_ENABLED_VALUE } from '../runtime/aiAgentBot.ts';
import { createDigestDmSender, createDigestPostDeleter } from '../runtime/digestDm.ts';
import { createWorkerRuntimePorts } from '../runtime/workerRuntime.ts';
import { CreateDailyDigestUseCase } from '../useCase/createDailyDigest.ts';
import { EmbedPendingDigestTopicsUseCase } from '../useCase/embedPendingDigestTopics.ts';
import { ExpireDigestsUseCase } from '../useCase/expireDigests.ts';
import { GetInstanceSettingsUseCase } from '../useCase/getInstanceSettings.ts';
import { RemoveExpiredDigestXPostsUseCase } from '../useCase/removeExpiredDigestXPosts.ts';
import { RequestDigestUseCase } from '../useCase/requestDigest.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { runIsolatedPerUser } from './runIsolatedPerUser.ts';
import type { ScheduledTask, ScheduledTaskContext } from './scheduledTasks.ts';

const createGetInstanceSettings = (env: IoriWorkerEnv, db: IoriD1Db) =>
  GetInstanceSettingsUseCase.create({
    instanceSettingsResolver: createD1InstanceSettingsResolver(db),
    origin: env.ORIGIN,
    defaultTimeZone: env.DEFAULT_TIME_ZONE,
  });

export const createDigestUseCases = (env: IoriWorkerEnv) => {
  const db = createD1Db(env.DB);
  return {
    digestSubscriptionsResolverByEnabled: createD1DigestSubscriptionsResolverByEnabled(db),
    getInstanceSettings: createGetInstanceSettings(env, db),
    expireDigests: ExpireDigestsUseCase.create({
      digestHeadersResolverByDigestDateBefore: createD1DigestHeadersResolverByDigestDateBefore(db),
      digestExpiredStore: createD1DigestExpiredStore(db),
      getInstanceSettingsUseCase: createGetInstanceSettings(env, db),
      now: Instant.now,
    }),
  } as const;
};

export type DigestSendingDeps = Readonly<{
  dmSender: DigestDmSender;
  deletePost: (postId: PostId) => Promise<Result<void, string>>;
}>;

export const createDigestSendingUseCases = (env: IoriWorkerEnv, deps: DigestSendingDeps) => {
  const db = createD1Db(env.DB);
  const now = Instant.now;
  const workersAi = env.AI as unknown as WorkersAiRunner | undefined;
  const getInstanceSettingsUseCase = createGetInstanceSettings(env, db);
  const createDailyDigest = CreateDailyDigestUseCase.create({
    digestSubscriptionResolverByUserId: createD1DigestSubscriptionResolverByUserId(db),
    digestHeadersResolverByUserIdAndDigestDate: createD1DigestHeadersResolverByUserIdAndDigestDate(db),
    latestDigestHeaderResolverByUserId: createD1LatestDigestHeaderResolverByUserId(db),
    digestItemUrlsResolverByUserId: createD1DigestItemUrlsResolverByUserId(db),
    embedPendingDigestTopicsUseCase: EmbedPendingDigestTopicsUseCase.create({
      digestTopicsResolverByUserId: createD1DigestTopicsResolverByUserId(db),
      digestTopicEmbeddedStore: createD1DigestTopicEmbeddedStore(db),
      textEmbedder: workersAi === undefined ? undefined : createWorkersAiEmbedder(workersAi),
      now,
    }),
    radarFeedEntriesResolverByFetchedSince: createD1RadarFeedEntriesResolverByFetchedSince(db),
    hatenaTrendsResolverByFetchedSince: createD1HatenaTrendsResolverByFetchedSince(db),
    timelineLinkTrendsResolverByUserId: createD1TimelineLinkTrendsResolverByUserId(db),
    interestVectorsResolverByUserId: createD1InterestVectorsResolverByUserId(db),
    recommendableArticlesResolverByFetchedSince: createD1RecommendableArticlesResolverByFetchedSince(db),
    safeFetcher: createSafeFetcher({ origin: env.ORIGIN }),
    textGenerator: workersAi === undefined ? undefined : createWorkersAiTextGenerator(workersAi),
    digestDmSender: deps.dmSender,
    digestCreatedStore: createD1DigestCreatedStore(db),
    getInstanceSettingsUseCase,
    now,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
  return {
    createDailyDigest,
    requestDigest: RequestDigestUseCase.create({
      digestRequestUsageRecorder: createD1DigestRequestUsageRecorder(db),
      createDailyDigestUseCase: createDailyDigest,
      getInstanceSettingsUseCase,
      now,
    }),
    removeExpiredDigestXPosts: RemoveExpiredDigestXPostsUseCase.create({
      digestsResolverByXPostsCreatedBefore: createD1DigestsResolverByXPostsCreatedBefore(db),
      digestXPostsRemovedStore: createD1DigestXPostsRemovedStore(db),
      deletePost: deps.deletePost,
      now,
    }),
  } as const;
};

type ResolveDigestSending = (
  env: IoriWorkerEnv,
  waitUntil: ScheduledTaskContext['waitUntil'],
) => Promise<DigestSendingDeps | undefined>;

const resolveBotDigestSending: ResolveDigestSending = async (env, waitUntil) => {
  if (env.IORI_AI_AGENT_BOT !== AI_AGENT_BOT_ENABLED_VALUE) {
    console.warn('iori digest: the ai agent bot is disabled, so the digest DM task did nothing.');
    return undefined;
  }
  const runtime = await createWorkerRuntimePorts(env, waitUntil);
  const botUser = await runtime.mastodon.userResolverByUsername.resolve(Username.parseOrThrow(AI_AGENT_BOT_USERNAME));
  const botActor = botUser.val === undefined
    ? undefined
    : (await runtime.mastodon.actorResolverByUserId.resolve(botUser.val.id)).val;
  if (botUser.val === undefined || botActor === undefined) {
    console.warn('iori digest: the ai agent bot user was not found, so the digest DM task did nothing.', {
      username: AI_AGENT_BOT_USERNAME,
    });
    return undefined;
  }
  const bot = { user: botUser.val, actor: botActor };
  const request = new Request(new URL('/', env.ORIGIN));
  const ctx = runtime.federation.createContext(request, undefined);
  return {
    dmSender: createDigestDmSender(runtime, bot, { request, ctx }),
    deletePost: createDigestPostDeleter(runtime, bot, { ctx }),
  };
};

export const createDailyDigestTaskFrom = (resolveSending: ResolveDigestSending): ScheduledTask => ({
  name: 'createDailyDigest',
  run: async ({ env, scheduledTime, waitUntil }) => {
    const useCases = createDigestUseCases(env);
    const subscriptions = await useCases.digestSubscriptionsResolverByEnabled.resolve();
    const instanceSettings = await useCases.getInstanceSettings.run();
    const now = Instant.orThrow(scheduledTime.getTime());
    const due = subscriptions.val.filter((subscription) =>
      DigestSubscription.isDeliveryDue(subscription, now, instanceSettings.val.timeZone)
    );
    if (due.length === 0) return;
    const sending = await resolveSending(env, waitUntil);
    if (sending === undefined) return;
    const { createDailyDigest } = createDigestSendingUseCases(env, sending);
    console.info('iori digest: delivery started.', { due: due.length });
    let processed = 0;
    let createdCount = 0;
    for (const subscription of due) {
      const created = await runIsolatedPerUser(
        'iori digest',
        subscription.userId,
        () => createDailyDigest.run({ userId: subscription.userId, trigger: 'scheduled' }),
      );
      processed += 1;
      if (created !== undefined) {
        createdCount += 1;
        console.info('iori digest created.', created);
      }
    }
    console.info('iori digest: delivery finished.', { due: due.length, processed, created: createdCount });
  },
});

export const removeExpiredDigestXPostsTaskFrom = (resolveSending: ResolveDigestSending): ScheduledTask => ({
  name: 'removeExpiredDigestXPosts',
  run: async ({ env, waitUntil }) => {
    const sending = await resolveSending(env, waitUntil);
    if (sending === undefined) return;
    const result = await createDigestSendingUseCases(env, sending).removeExpiredDigestXPosts.run();
    console.info('iori digest X posts removed.', result.val);
  },
});

export const createDailyDigestTask = createDailyDigestTaskFrom(resolveBotDigestSending);

export const removeExpiredDigestXPostsTask = removeExpiredDigestXPostsTaskFrom(resolveBotDigestSending);

export const expireDigestsTask: ScheduledTask = {
  name: 'expireDigests',
  run: async ({ env }) => {
    const result = await createDigestUseCases(env).expireDigests.run();
    console.info('iori digests expired.', result.val);
  },
};
