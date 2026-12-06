import { RA } from '@iwasa-kosui/result';

import { parseFeed } from '../adaptor/feed/parseFeed.ts';
import type { SafeFetcher } from '../adaptor/http/safeFetch.ts';
import { Instant } from '../domain/instant/instant.ts';
import {
  buildInterestFeedPostText,
  buildInterestFeedSummaryText,
  classifyInterestFeedEntry,
} from '../domain/interestSource/interestFeedText.ts';
import type {
  InterestSourceContentChangedStore,
  InterestSourceCreatedStore,
  InterestSourceDeletedStore,
  InterestSourceEmbeddedStore,
  InterestSourceKind,
  InterestSourceParseError,
  InterestSourcesResolverByUserIdAndKindIncludingDeleted,
  InterestSourcesResolverByUserIdAndKindsPendingEmbedding,
} from '../domain/interestSource/interestSource.ts';
import { type DesiredInterestSource, InterestSourceDiff } from '../domain/interestSource/interestSourceDiff.ts';
import type { UserId } from '../domain/user/userId.ts';
import { sha256Hex } from '../helper/sha256.ts';
import type { TextEmbedder } from '../ports/textEmbedder.ts';
import { runWithConcurrency } from './collectFeedEntries.ts';
import { applyInterestSourceDiff } from './helper/applyInterestSourceDiff.ts';
import { embedInterestSources, type EmbedTarget } from './helper/embedInterestSources.ts';
import type { UseCase } from './useCase.ts';

export const INTEREST_FEED_MAX_ITEMS = 100;
export const INTEREST_FEED_MARKDOWN_FETCH_CONCURRENCY = 4;
const FETCH_OPTIONS = { timeoutMs: 10_000, maxBytes: 2 * 1024 * 1024, maxRedirects: 3 } as const;
const INTEREST_FEED_KINDS = ['kosui_post', 'kosui_talk', 'kosui_external'] as const satisfies ReadonlyArray<
  InterestSourceKind
>;

type Input = Readonly<{ userId: UserId; feedUrl: string }>;

type Ok = Readonly<{ created: number; changed: number; deleted: number; embedded: number }>;

type InterestFeedUnavailableError = Readonly<{
  type: 'InterestFeedUnavailableError';
  message: string;
}>;

const InterestFeedUnavailableError = {
  create: (reason: string): InterestFeedUnavailableError => ({
    type: 'InterestFeedUnavailableError',
    message: `The interest feed could not be read: ${reason}`,
  }),
} as const;

type Err = InterestFeedUnavailableError | InterestSourceParseError;

export type SyncInterestFeedSourcesUseCase = UseCase<Input, Ok, Err>;

type Deps = Readonly<{
  interestSourcesResolverByUserIdAndKindIncludingDeleted: InterestSourcesResolverByUserIdAndKindIncludingDeleted;
  interestSourcesResolverByUserIdAndKindsPendingEmbedding: InterestSourcesResolverByUserIdAndKindsPendingEmbedding;
  interestSourceCreatedStore: InterestSourceCreatedStore;
  interestSourceContentChangedStore: InterestSourceContentChangedStore;
  interestSourceDeletedStore: InterestSourceDeletedStore;
  interestSourceEmbeddedStore: InterestSourceEmbeddedStore;
  safeFetcher: Pick<SafeFetcher, 'fetchText'>;
  textEmbedder: TextEmbedder | undefined;
  now: () => Instant;
}>;

type InterestFeedEntry = Readonly<{
  kind: (typeof INTEREST_FEED_KINDS)[number];
  text: string;
  desired: DesiredInterestSource;
}>;

const isOriginOf = (url: string, origin: string): boolean => URL.canParse(url) && new URL(url).origin === origin;

const keyOf = (kind: InterestSourceKind, ref: string): string => `${kind}\n${ref}`;

const create = ({
  interestSourcesResolverByUserIdAndKindIncludingDeleted,
  interestSourcesResolverByUserIdAndKindsPendingEmbedding,
  interestSourceCreatedStore,
  interestSourceContentChangedStore,
  interestSourceDeletedStore,
  interestSourceEmbeddedStore,
  safeFetcher,
  textEmbedder,
  now,
}: Deps): SyncInterestFeedSourcesUseCase => {
  const fetchMarkdown = async (url: string): Promise<string | undefined> => {
    const fetched = await safeFetcher.fetchText(`${url}.md`, FETCH_OPTIONS);
    if (fetched.ok && fetched.val.body !== undefined) return fetched.val.body;
    console.warn('iori interest sources: fetching the markdown failed, so the description is used instead.', {
      url,
      errorMessage: fetched.ok ? 'The response had no body.' : fetched.err.message,
    });
    return undefined;
  };

  const run = async ({ userId, feedUrl }: Input): RA<Ok, Err> => {
    if (!URL.canParse(feedUrl)) return RA.err(InterestFeedUnavailableError.create('The feed URL is not valid.'));
    const feedOrigin = new URL(feedUrl).origin;
    const fetched = await safeFetcher.fetchText(feedUrl, FETCH_OPTIONS);
    if (!fetched.ok) return RA.err(InterestFeedUnavailableError.create(fetched.err.message));
    if (fetched.val.body === undefined) return RA.err(InterestFeedUnavailableError.create('The response had no body.'));
    const parsed = parseFeed(fetched.val.body, { maxItems: INTEREST_FEED_MAX_ITEMS });
    if (!parsed.ok) return RA.err(InterestFeedUnavailableError.create(parsed.err.message));
    if (parsed.val.length === 0) return RA.err(InterestFeedUnavailableError.create('The feed has no items.'));

    const seenUrls = new Set<string>();
    const items = parsed.val.filter((item) => !seenUrls.has(item.url) && seenUrls.add(item.url));
    const markdowns = new Map<string, string>();
    const markdownFailedUrls = new Set<string>();
    await runWithConcurrency(
      items.filter((item) =>
        classifyInterestFeedEntry(item.title).kind === 'kosui_post' && isOriginOf(item.url, feedOrigin)
      ),
      INTEREST_FEED_MARKDOWN_FETCH_CONCURRENCY,
      async (item) => {
        const markdown = await fetchMarkdown(item.url);
        if (markdown !== undefined) markdowns.set(item.url, markdown);
        else markdownFailedUrls.add(item.url);
      },
    );
    const timestamp = now();
    const entries: InterestFeedEntry[] = await Promise.all(items.map(async (item): Promise<InterestFeedEntry> => {
      const { kind, title } = classifyInterestFeedEntry(item.title);
      const markdown = markdowns.get(item.url);
      const text = kind === 'kosui_post' && markdown !== undefined
        ? buildInterestFeedPostText(title, markdown)
        : buildInterestFeedSummaryText(title, item.description);
      const published = item.publishedAt === null ? undefined : Instant.of(item.publishedAt.getTime());
      return {
        kind,
        text,
        desired: {
          ref: item.url,
          contentHash: await sha256Hex(text),
          occurredAt: published?.ok ? published.val : timestamp,
        },
      };
    }));

    let created = 0;
    let changed = 0;
    let deleted = 0;
    for (const kind of INTEREST_FEED_KINDS) {
      const existing = await interestSourcesResolverByUserIdAndKindIncludingDeleted.resolve({ userId, kind });
      const retainedRefs = new Set(
        existing.val
          .filter((source) => source.deletedAt === null && markdownFailedUrls.has(source.ref))
          .map((source) => source.ref),
      );
      const diff = InterestSourceDiff.compute(
        existing.val.filter((source) => !retainedRefs.has(source.ref)),
        entries
          .filter((entry) => entry.kind === kind && !retainedRefs.has(entry.desired.ref))
          .map((entry) => entry.desired),
      );
      const applied = await applyInterestSourceDiff(
        { interestSourceCreatedStore, interestSourceContentChangedStore, interestSourceDeletedStore, now },
        { userId, kind },
        diff,
      );
      if (!applied.ok) return applied;
      created += applied.val.created.length;
      changed += applied.val.changed.length;
      deleted += applied.val.deleted;
    }

    let embedded = 0;
    if (textEmbedder !== undefined) {
      const pending = await interestSourcesResolverByUserIdAndKindsPendingEmbedding.resolve({
        userId,
        kinds: INTEREST_FEED_KINDS,
        limit: INTEREST_FEED_MAX_ITEMS,
      });
      const textByKey = new Map(entries.map((entry) => [keyOf(entry.kind, entry.desired.ref), entry]));
      const targets = pending.val.flatMap((source): EmbedTarget[] => {
        const entry = textByKey.get(keyOf(source.kind, source.ref));
        return entry !== undefined && entry.desired.contentHash === source.contentHash
          ? [{ source, text: entry.text }]
          : [];
      });
      const result = await embedInterestSources({ textEmbedder, interestSourceEmbeddedStore, now }, targets);
      if (result.ok) embedded = result.val;
      else {console.error('iori interest sources: embedding the interest feed entries failed.', {
          errorMessage: result.err.message,
        });}
    }
    return RA.ok({ created, changed, deleted, embedded });
  };

  return { run };
};

export const SyncInterestFeedSourcesUseCase = {
  create,
} as const;
