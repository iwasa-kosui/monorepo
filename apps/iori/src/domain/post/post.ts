import type { RA } from '@iwasa-kosui/result';
import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { ActorId } from '../actor/actorId.ts';
import type { RemoteActorProfile } from '../actor/remoteActor.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import type { PostImage as StoredPostImage } from '../image/image.ts';
import type { ImageId } from '../image/imageId.ts';
import { Instant } from '../instant/instant.ts';
import type { LinkPreview } from '../linkPreview/linkPreview.ts';
import type { PageRequest } from '../page/page.ts';
import { UserId } from '../user/userId.ts';
import type { Username } from '../user/username.ts';
import { DirectPostParticipants } from './directPostParticipants.ts';
import { PostId } from './postId.ts';
import type { RemotePostPoll } from './remotePostPoll.ts';
import { Visibility } from './visibility.ts';

const localPostZodType = z.object({
  type: z.literal('local'),
  postId: PostId.zodType,
  actorId: ActorId.zodType,
  content: z.string(),
  createdAt: Instant.zodType,
  userId: UserId.zodType,
  inReplyToUri: z.nullable(z.string()),
  summary: z.nullable(z.string()),
  sensitive: z.boolean(),
  visibility: Visibility.zodTypeOrPublic,
  editedAt: z.optional(Instant.zodType),
});
const remotePostZodType = z.object({
  type: z.literal('remote'),
  postId: PostId.zodType,
  actorId: ActorId.zodType,
  content: z.string(),
  createdAt: Instant.zodType,
  uri: z.string(),
  url: z.nullable(z.string()).optional(),
  inReplyToUri: z.nullable(z.string()),
  visibility: z.nullable(Visibility.zodType),
  summary: z.nullable(z.string()),
  sensitive: z.boolean(),
  editedAt: z.nullable(Instant.zodType).optional(),
});

export type LocalPost = z.infer<typeof localPostZodType>;
export const LocalPost = Schema.create(localPostZodType);
export type RemotePost = z.infer<typeof remotePostZodType>;
export const RemotePost = Schema.create(remotePostZodType);
export type Post = LocalPost | RemotePost;
export type PostImage = { imageId: ImageId; url: string; altText: string | null; mediaType?: string | null };
export type PostReaction = { emoji: string; count: number; emojiImageUrl: string | null };
export type PostWithAuthor = Post & {
  username: Username;
  authorUri: string;
  authorAcct: string | null;
  logoUri: string | undefined;
  liked: boolean;
  reposted: boolean;
  images: PostImage[];
  likeCount: number;
  repostCount: number;
  reactions: PostReaction[];
  linkPreviews: LinkPreview[];
};

const zodType = z.union([localPostZodType, remotePostZodType]);
const schema = Schema.create(zodType);
type PostAggregate = Agg.Aggregate<PostId, 'post', Post>;

export type PostEvent<
  TAggregateState extends Agg.InferState<PostAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<PostAggregate, TAggregateState, TEventName, TEventPayload>;

export const PostEvent = AggregateEvent.createFactory<PostAggregate>('post');

export type PostCreated = PostEvent<
  Post,
  'post.created',
  Post & { quoteUri: string | null; sourceText: string | null; participantActorUris: ReadonlyArray<string> }
>;
export type RemotePostCreated = PostEvent<
  RemotePost,
  'post.remotePostCreated',
  RemotePost & {
    recipientActorUris: ReadonlyArray<string>;
    quoteUri: string | null;
    participantActorUris: ReadonlyArray<string>;
    poll: RemotePostPoll | null;
  }
>;
export type PostUpdated = PostEvent<
  LocalPost,
  'post.updated',
  {
    postId: PostId;
    content: string;
    summary: string | null;
    sensitive: boolean;
    sourceText: string;
    participantActorUris: ReadonlyArray<string>;
    editedAt: Instant;
  }
>;
export type RemotePostUpdated = PostEvent<
  RemotePost,
  'post.remotePostUpdated',
  RemotePost & {
    recipientActorUris: ReadonlyArray<string>;
    previousRecipientActorUris: ReadonlyArray<string>;
    participantActorUris: ReadonlyArray<string>;
    images: ReadonlyArray<StoredPostImage>;
    poll: RemotePostPoll | null;
  }
>;
export type RemotePostPollUpdated = PostEvent<
  RemotePost,
  'post.remotePostPollUpdated',
  { postId: PostId; poll: RemotePostPoll }
>;
export type PostDeletedDetails = Readonly<{
  type: Post['type'];
  actorId: ActorId;
  visibility: Visibility | null;
}>;
export type PostDeleted = PostEvent<
  undefined,
  'post.deleted',
  { postId: PostId; deletedAt: Instant } & PostDeletedDetails
>;

const createPost = (now: Instant) =>
(
  payload:
    & Omit<
      LocalPost,
      'type' | 'createdAt' | 'postId' | 'inReplyToUri' | 'summary' | 'sensitive' | 'visibility' | 'editedAt'
    >
    & {
      inReplyToUri?: string | null;
      summary?: string | null;
      sensitive?: boolean;
      visibility?: Visibility;
      quoteUri?: string | null;
      sourceText?: string | null;
      participantActorUris?: ReadonlyArray<string>;
    },
): PostEvent<
  LocalPost,
  'post.created',
  LocalPost & { quoteUri: string | null; sourceText: string | null; participantActorUris: ReadonlyArray<string> }
> => {
  const postId = PostId.generate();
  const { quoteUri = null, sourceText = null, participantActorUris = [], ...postPayload } = payload;
  const post: LocalPost = {
    ...postPayload,
    postId,
    type: 'local',
    createdAt: now,
    inReplyToUri: postPayload.inReplyToUri ?? null,
    summary: postPayload.summary ?? null,
    sensitive: postPayload.sensitive ?? false,
    visibility: postPayload.visibility ?? 'public',
  };
  return PostEvent.create(
    postId,
    post,
    'post.created',
    {
      ...post,
      quoteUri,
      sourceText,
      participantActorUris: DirectPostParticipants.of(post.visibility, participantActorUris),
    },
    now,
  );
};

const updatePost = (now: Instant) =>
(
  post: LocalPost,
  changes: Readonly<{
    content: string;
    summary: string | null;
    sensitive: boolean;
    sourceText: string;
    participantActorUris?: ReadonlyArray<string>;
  }>,
): PostUpdated => {
  const { sourceText, participantActorUris = [], ...fields } = changes;
  const updated: LocalPost = { ...post, ...fields, editedAt: now };
  return PostEvent.create(
    post.postId,
    updated,
    'post.updated',
    {
      postId: post.postId,
      ...fields,
      sourceText,
      participantActorUris: DirectPostParticipants.of(post.visibility, participantActorUris),
      editedAt: now,
    },
    now,
  );
};

const createRemotePost = (now: Instant) =>
(
  payload:
    & Omit<RemotePost, 'type' | 'createdAt' | 'postId' | 'url' | 'inReplyToUri' | 'summary' | 'sensitive'>
    & {
      url?: string | null;
      inReplyToUri?: string | null;
      summary?: string | null;
      sensitive?: boolean;
      recipientActorUris?: ReadonlyArray<string>;
      quoteUri?: string | null;
      authorActorUri?: string;
      mentionedActorUris?: ReadonlyArray<string>;
      poll?: RemotePostPoll;
    },
): RemotePostCreated => {
  const {
    recipientActorUris = [],
    quoteUri = null,
    authorActorUri,
    mentionedActorUris = [],
    poll = null,
    ...postPayload
  } = payload;
  const postId = PostId.generate();
  const post: RemotePost = {
    ...postPayload,
    postId,
    type: 'remote',
    createdAt: now,
    url: postPayload.url ?? null,
    inReplyToUri: postPayload.inReplyToUri ?? null,
    summary: postPayload.summary ?? null,
    sensitive: postPayload.sensitive ?? false,
  };
  return PostEvent.create(
    postId,
    post,
    'post.remotePostCreated',
    {
      ...post,
      recipientActorUris,
      quoteUri,
      participantActorUris: DirectPostParticipants.of(post.visibility, [
        authorActorUri,
        ...mentionedActorUris,
        ...recipientActorUris,
      ]),
      poll,
    },
    Instant.now(),
  );
};

export type RemotePostEdit = Readonly<{
  content: string;
  summary: string | null;
  sensitive: boolean;
  editedAt: Instant;
  visibility: Visibility | null;
  recipientActorUris: ReadonlyArray<string>;
  previousRecipientActorUris: ReadonlyArray<string>;
  authorActorUri?: string;
  mentionedActorUris?: ReadonlyArray<string>;
  images: ReadonlyArray<StoredPostImage>;
  poll?: RemotePostPoll;
}>;

const isNewerEdit = (post: RemotePost, editedAt: Instant): boolean =>
  post.editedAt === undefined || post.editedAt === null || editedAt > post.editedAt;

const updateRemotePost = (now: Instant) => (post: RemotePost, edit: RemotePostEdit): RemotePostUpdated => {
  const {
    recipientActorUris,
    previousRecipientActorUris,
    authorActorUri,
    mentionedActorUris = [],
    images,
    visibility,
    poll = null,
    ...changed
  } = edit;
  const updated: RemotePost = { ...post, ...changed, visibility: Visibility.narrow(post.visibility, visibility) };
  return PostEvent.create(
    post.postId,
    updated,
    'post.remotePostUpdated',
    {
      ...updated,
      recipientActorUris,
      previousRecipientActorUris,
      participantActorUris: DirectPostParticipants.of(updated.visibility, [
        authorActorUri,
        ...mentionedActorUris,
        ...recipientActorUris,
      ]),
      images,
      poll,
    },
    now,
  );
};

const updateRemotePostPoll = (now: Instant) => (post: RemotePost, poll: RemotePostPoll): RemotePostPollUpdated =>
  PostEvent.create(post.postId, post, 'post.remotePostPollUpdated', { postId: post.postId, poll }, now);

const deletePost = (now: Instant) => (postId: PostId, details: PostDeletedDetails): PostDeleted => {
  return PostEvent.create(
    postId,
    undefined,
    'post.deleted',
    { postId, deletedAt: now, ...details },
    now,
  );
};

const isVisibleToAnonymous = (post: Post): boolean => Visibility.isVisibleToAnonymous(post.visibility);

export const Post = {
  ...schema,
  createPost,
  createRemotePost,
  updatePost,
  updateRemotePost,
  updateRemotePostPoll,
  isNewerEdit,
  deletePost,
  isVisibleToAnonymous,
} as const;

export type PostCreatedStore = Agg.SingleEventStore<PostCreated | RemotePostCreated>;
export type PostUpdatedStore = Agg.Store<PostUpdated>;
export type RemotePostUpdatedStore = Readonly<{
  store: (event: RemotePostUpdated) => RA<Readonly<{ written: boolean }>, never>;
}>;
export type RemotePostPollUpdatedStore = Agg.Store<RemotePostPollUpdated>;
export type PostDeletedStore = Agg.SingleEventStore<PostDeleted>;
export type PostResolver = Agg.Resolver<PostId, Post | undefined>;
export type PostSourceTextResolver = Agg.Resolver<PostId, string | null>;
export type PostVersion = Readonly<{
  content: string;
  summary: string | null;
  sensitive: boolean;
  createdAt: Instant;
}>;
export type PostVersionsResolverByPostId = Agg.Resolver<PostId, ReadonlyArray<PostVersion>>;
export type PostQuote = Readonly<{
  uri: string;
  author: Readonly<{ id: string; inboxUrl: string; username: string | null }> | null;
}>;
export type PostQuotesResolverByPostIds = Agg.Resolver<ReadonlyArray<PostId>, ReadonlyMap<PostId, PostQuote>>;
export type PostResolverByUri = Agg.Resolver<{ uri: string }, RemotePost | undefined>;
export type LocalPostResolverByUri = Agg.Resolver<{ uri: string }, LocalPost | undefined>;
export type RemotePostRecipientsResolverByPostId = Agg.Resolver<PostId, ReadonlyArray<string>>;
export type RemotePostUrisResolverByUris = Agg.Resolver<{ uris: readonly string[] }, readonly string[]>;
export type LocalPostUrisResolverByUris = Agg.Resolver<{ uris: readonly string[] }, readonly string[]>;
export type RemotePostAttachment = Readonly<{ url: string; altText: string | null; mediaType: string | null }>;
export type RemotePostIdentity = Readonly<{
  uri: string;
  url?: string | null;
  content: string;
  authorIdentity: Readonly<{
    uri: string;
    inboxUrl: string;
    url?: string;
    username?: string;
    logoUri?: string;
    profile?: RemoteActorProfile;
  }>;
  inReplyToUri?: string | null;
  summary?: string | null;
  sensitive?: boolean;
  visibility: Visibility | null;
  recipientActorUris?: ReadonlyArray<string>;
  mentionedActorUris?: ReadonlyArray<string>;
  quoteUri?: string | null;
  attachments?: readonly RemotePostAttachment[];
  publishedAt?: Instant;
  poll?: RemotePostPoll;
}>;
export type RemotePostUpserter = Agg.Resolver<RemotePostIdentity, RemotePost>;
export type ThreadResolver = Agg.Resolver<
  { postId: PostId; currentActorId?: ActorId; onlyVisibleToViewer?: boolean },
  { currentPost: PostWithAuthor | null; ancestors: PostWithAuthor[]; descendants: PostWithAuthor[] }
>;
export type PostsWithAuthorResolverByPostIds = Agg.Resolver<
  { postIds: ReadonlyArray<PostId>; currentActorId: ActorId | undefined; onlyVisibleToViewer?: boolean },
  ReadonlyMap<PostId, PostWithAuthor>
>;
export type LocalPostsResolverByPage = Agg.Resolver<
  { currentActorId: ActorId | undefined; mutedActorIds: ReadonlyArray<ActorId>; page: PageRequest },
  PostWithAuthor[]
>;
export type PostsResolverByActorId = Agg.Resolver<ActorId, Post[]>;
export type PostsResolverByActorIds = Agg.Resolver<
  { actorIds: ActorId[]; currentActorId: ActorId | undefined; createdAt: Instant | undefined },
  (PostWithAuthor)[]
>;
export type PostsResolverByActorIdWithPagination = Agg.Resolver<
  { actorId: ActorId; currentActorId: ActorId | undefined; createdAt: Instant | undefined },
  (PostWithAuthor)[]
>;
export type LikedPostsResolverByActorId = Agg.Resolver<
  { actorId: ActorId; currentActorId: ActorId | undefined; createdAt: Instant | undefined },
  PostWithAuthor[]
>;
export type PostNotFoundError = Readonly<{
  type: 'PostNotFoundError';
  message: string;
  detail: {
    postId: PostId;
  };
}>;

export const PostNotFoundError = {
  create: (postId: PostId): PostNotFoundError => ({
    type: 'PostNotFoundError',
    message: `The post with ID "${postId}" was not found.`,
    detail: { postId },
  }),
} as const;
