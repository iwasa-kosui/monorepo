import { RA } from '@iwasa-kosui/result';

import type {
  DigestTopic,
  DigestTopicEmbeddedStore,
  DigestTopicsResolverByUserId,
  StoredDigestTopic,
} from '../domain/digestTopic/digestTopic.ts';
import type { Instant } from '../domain/instant/instant.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { TextEmbedder } from '../ports/textEmbedder.ts';
import { embedDigestTopics } from './helper/embedDigestTopics.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ userId: UserId }>;

type Ok = Readonly<{ embedded: number; topics: ReadonlyArray<StoredDigestTopic> }>;

type Err = never;

export type EmbedPendingDigestTopicsUseCase = UseCase<Input, Ok, Err>;

type Deps = Readonly<{
  digestTopicsResolverByUserId: DigestTopicsResolverByUserId;
  digestTopicEmbeddedStore: DigestTopicEmbeddedStore;
  textEmbedder: TextEmbedder | undefined;
  now: () => Instant;
}>;

const create = ({
  digestTopicsResolverByUserId,
  digestTopicEmbeddedStore,
  textEmbedder,
  now,
}: Deps): EmbedPendingDigestTopicsUseCase => {
  const run = async ({ userId }: Input): RA<Ok, Err> => {
    const registered = (await digestTopicsResolverByUserId.resolve(userId)).val;
    const pending: DigestTopic[] = registered.filter((topic) => topic.embedding === null).map((
      { embedding: _embedding, excludeEmbedding: _excludeEmbedding, ...topic },
    ) => topic);
    if (textEmbedder === undefined || pending.length === 0) {
      return RA.ok({ embedded: 0, topics: registered });
    }

    const embedded = await embedDigestTopics({ textEmbedder, digestTopicEmbeddedStore, now }, pending);
    const topics = (await digestTopicsResolverByUserId.resolve(userId)).val;
    return RA.ok({ embedded, topics });
  };

  return { run };
};

export const EmbedPendingDigestTopicsUseCase = {
  create,
} as const;
