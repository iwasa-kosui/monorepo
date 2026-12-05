import { createD1ActorResolverByUserId } from '../adaptor/d1/actor/actorResolverByUserId.ts';
import { createD1Db } from '../adaptor/d1/client.ts';
import { createD1DigestSubscriptionsResolverByEnabled } from '../adaptor/d1/digestSubscription/digestSubscriptionsResolverByEnabled.ts';
import { createD1InterestSourceContentChangedStore } from '../adaptor/d1/interestSource/interestSourceContentChangedStore.ts';
import { createD1InterestSourceCreatedStore } from '../adaptor/d1/interestSource/interestSourceCreatedStore.ts';
import { createD1InterestSourceDeletedStore } from '../adaptor/d1/interestSource/interestSourceDeletedStore.ts';
import { createD1InterestSourceEmbeddedStore } from '../adaptor/d1/interestSource/interestSourceEmbeddedStore.ts';
import { createD1InterestSourcesResolverByUserIdAndKindIncludingDeleted } from '../adaptor/d1/interestSource/interestSourcesResolverByUserIdAndKindIncludingDeleted.ts';
import { createD1InterestSourcesResolverByUserIdAndKindsPendingEmbedding } from '../adaptor/d1/interestSource/interestSourcesResolverByUserIdAndKindsPendingEmbedding.ts';
import { createD1LikedPostContentsResolverByLikeIds } from '../adaptor/d1/interestSource/likedPostContentsResolverByLikeIds.ts';
import { createD1OwnLikeContentsResolverByActorId } from '../adaptor/d1/interestSource/ownLikeContentsResolverByActorId.ts';
import { createD1OwnPostContentsResolverByActorId } from '../adaptor/d1/interestSource/ownPostContentsResolverByActorId.ts';
import { createD1PostContentsResolverByPostIds } from '../adaptor/d1/interestSource/postContentsResolverByPostIds.ts';
import { createD1AdminUsersResolver } from '../adaptor/d1/user/adminUsersResolver.ts';
import { createSafeFetcher } from '../adaptor/http/safeFetch.ts';
import { createWorkersAiEmbedder } from '../adaptor/workersAi/workersAiEmbedder.ts';
import type { WorkersAiRunner } from '../adaptor/workersAi/workersAiRunner.ts';
import { Instant } from '../domain/instant/instant.ts';
import { EmbedOwnInterestSourcesUseCase } from '../useCase/embedOwnInterestSources.ts';
import { SyncInterestFeedSourcesUseCase } from '../useCase/syncInterestFeedSources.ts';
import { SyncOwnInterestSourcesUseCase } from '../useCase/syncOwnInterestSources.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { runIsolatedPerUser } from './runIsolatedPerUser.ts';
import type { ScheduledTask } from './scheduledTasks.ts';

export const createInterestUseCases = (env: IoriWorkerEnv) => {
  const db = createD1Db(env.DB);
  const now = Instant.now;
  const workersAi = env.AI as unknown as WorkersAiRunner | undefined;
  const textEmbedder = workersAi === undefined ? undefined : createWorkersAiEmbedder(workersAi);
  const interestSourceCreatedStore = createD1InterestSourceCreatedStore(db);
  const interestSourceContentChangedStore = createD1InterestSourceContentChangedStore(db);
  const interestSourceDeletedStore = createD1InterestSourceDeletedStore(db);
  const interestSourceEmbeddedStore = createD1InterestSourceEmbeddedStore(db);
  const interestSourcesResolverByUserIdAndKindIncludingDeleted =
    createD1InterestSourcesResolverByUserIdAndKindIncludingDeleted(db);
  const interestSourcesResolverByUserIdAndKindsPendingEmbedding =
    createD1InterestSourcesResolverByUserIdAndKindsPendingEmbedding(db);
  return {
    adminUsersResolver: createD1AdminUsersResolver(db),
    digestSubscriptionsResolverByEnabled: createD1DigestSubscriptionsResolverByEnabled(db),
    syncInterestFeedSources: SyncInterestFeedSourcesUseCase.create({
      interestSourcesResolverByUserIdAndKindIncludingDeleted,
      interestSourcesResolverByUserIdAndKindsPendingEmbedding,
      interestSourceCreatedStore,
      interestSourceContentChangedStore,
      interestSourceDeletedStore,
      interestSourceEmbeddedStore,
      safeFetcher: createSafeFetcher({ origin: env.ORIGIN }),
      textEmbedder,
      now,
    }),
    syncOwnInterestSources: SyncOwnInterestSourcesUseCase.create({
      actorResolverByUserId: createD1ActorResolverByUserId(db),
      ownPostContentsResolverByActorId: createD1OwnPostContentsResolverByActorId(db),
      ownLikeContentsResolverByActorId: createD1OwnLikeContentsResolverByActorId(db),
      interestSourcesResolverByUserIdAndKindIncludingDeleted,
      interestSourceCreatedStore,
      interestSourceContentChangedStore,
      interestSourceDeletedStore,
      now,
    }),
    embedOwnInterestSources: EmbedOwnInterestSourcesUseCase.create({
      interestSourcesResolverByUserIdAndKindsPendingEmbedding,
      postContentsResolverByPostIds: createD1PostContentsResolverByPostIds(db),
      likedPostContentsResolverByLikeIds: createD1LikedPostContentsResolverByLikeIds(db),
      interestSourceEmbeddedStore,
      textEmbedder,
      now,
    }),
  } as const;
};

export const syncInterestFeedSourcesTask: ScheduledTask = {
  name: 'syncInterestFeedSources',
  run: async ({ env }) => {
    const feedUrl = env.IORI_INTEREST_FEED_URL?.trim();
    if (feedUrl === undefined || feedUrl === '') {
      console.info('iori interest feed sync is disabled.');
      return;
    }
    const useCases = createInterestUseCases(env);
    const admins = await useCases.adminUsersResolver.resolve();
    if (admins.val.length === 0) {
      console.warn('iori interest sources: the instance admin was not found.');
      return;
    }
    for (const admin of admins.val) {
      const result = await useCases.syncInterestFeedSources.run({ userId: admin.id, feedUrl });
      if (!result.ok) throw new Error(result.err.message);
      console.info('iori interest sources synced.', { source: 'feed', ...result.val });
    }
  },
};

export const syncOwnInterestSourcesTask: ScheduledTask = {
  name: 'syncOwnInterestSources',
  run: async ({ env }) => {
    const useCases = createInterestUseCases(env);
    const subscriptions = await useCases.digestSubscriptionsResolverByEnabled.resolve();
    for (const subscription of subscriptions.val) {
      const result = await runIsolatedPerUser(
        'iori interest sources sync',
        subscription.userId,
        () => useCases.syncOwnInterestSources.run({ userId: subscription.userId }),
      );
      if (result !== undefined) console.info('iori interest sources synced.', { source: 'iori', ...result });
    }
  },
};

export const embedOwnInterestSourcesTask: ScheduledTask = {
  name: 'embedOwnInterestSources',
  run: async ({ env }) => {
    const useCases = createInterestUseCases(env);
    const subscriptions = await useCases.digestSubscriptionsResolverByEnabled.resolve();
    for (const subscription of subscriptions.val) {
      const result = await runIsolatedPerUser(
        'iori interest sources embed',
        subscription.userId,
        () => useCases.embedOwnInterestSources.run({ userId: subscription.userId }),
      );
      if (result !== undefined) console.info('iori interest sources embedded.', { source: 'iori', ...result });
    }
  },
};
