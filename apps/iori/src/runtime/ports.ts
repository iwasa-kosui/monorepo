import type { Context, Federation } from '@fedify/fedify';
import type { ResultAsync } from '@iwasa-kosui/result';

import type { ActorResolverById } from '../adaptor/d1/actor/actorResolverById.ts';
import type { IoriD1Db } from '../adaptor/d1/client.ts';
import type { RemoteActorLookup } from '../adaptor/fedify/remoteActorLookup.ts';
import type { StatusAssembler } from '../adaptor/mastodon/statusAssembler.ts';
import type { createPostImageR2ObjectStore } from '../adaptor/r2/postImageObjectStore.ts';
import type {
  ActorIdsResolverByFollowerIdWithPagination,
  ActorIdsResolverByFollowingIdWithPagination,
} from '../domain/actor/accountProfile.ts';
import type {
  AccountRelationshipsResolverByActorIds,
  ActorIdResolverByAcct,
  ActorIdsResolverByMentionQuery,
} from '../domain/actor/accountRelationship.ts';
import type { AccountStatsResolverByActorId } from '../domain/actor/accountStats.ts';
import type { ActorResolverByUserId, ActorsResolverByFollowerId } from '../domain/actor/actor.ts';
import type { ActorId } from '../domain/actor/actorId.ts';
import type { Article, PublishedArticlesWithAuthorResolver } from '../domain/article/article.ts';
import type { ArticleId } from '../domain/article/articleId.ts';
import type { ArticleBodyResolver } from '../domain/articleBody/articleBody.ts';
import type { BlockedActorsResolverByUserIdWithPagination } from '../domain/block/block.ts';
import type { BlueskyCrosspostStatusReportResolver } from '../domain/blueskyCrosspost/blueskyCrosspost.ts';
import type { BookmarkedPostIdsResolverByActorIdWithPagination } from '../domain/bookmark/bookmark.ts';
import type {
  HatenaTrendsResolverByFetchedSince,
  TimelineLinkTrendsResolverByUserId,
} from '../domain/digest/digestMaterial.ts';
import type { DigestSubscriptionResolverByUserId } from '../domain/digestSubscription/digestSubscription.ts';
import type { DigestTopicsResolverByUserId } from '../domain/digestTopic/digestTopic.ts';
import type { FederatedTimelineItemsResolver } from '../domain/federatedTimeline/federatedTimelineItem.ts';
import type {
  DirectMessageActorsResolverByUris,
  DirectMessageNotificationsReadMarker,
  DirectMessagePostsResolver,
} from '../domain/fediverseConversation/fediverseConversation.ts';
import type { AllFeedSourcesResolver } from '../domain/feedSource/feedSource.ts';
import type { InstanceStatsResolver } from '../domain/instance/instanceStats.ts';
import type { LikedPostIdsResolverByActorIdWithPagination } from '../domain/like/like.ts';
import type { MarkersResolverByUserId } from '../domain/marker/marker.ts';
import type { MediaUploadResolver } from '../domain/mediaUpload/mediaUpload.ts';
import type { MutedActorIdsResolverByUserId, MutedActorsResolverByUserIdWithPagination } from '../domain/mute/mute.ts';
import type {
  NotificationCountResolverSinceMarker,
  NotificationIdsResolverByUserIdAndCreatedAt,
  NotificationResolverByUserIdAndId,
  NotificationsResolverByPage,
} from '../domain/notification/notification.ts';
import type { OAuthApplicationResolver } from '../domain/oauth/oauthApplication.ts';
import type { AccountStatusItemsResolverByActorId } from '../domain/post/accountStatusItem.ts';
import type {
  LocalPostsResolverByPage,
  PostSourceTextResolver,
  PostsWithAuthorResolverByPostIds,
  PostVersionsResolverByPostId,
  ThreadResolver,
} from '../domain/post/post.ts';
import type { RegistrationModeResolver } from '../domain/registration/registrationPolicy.ts';
import type { AllRelaysResolver } from '../domain/relay/relay.ts';
import type { RepostResolver, RepostResolverById } from '../domain/repost/repost.ts';
import type { SessionResolver } from '../domain/session/session.ts';
import type { TimelineItemsResolverByActorIds } from '../domain/timeline/timelineItem.ts';
import type { UserResolver, UserResolverByUsername } from '../domain/user/user.ts';
import type { AdminUsersResolver } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { UserPreferencesResolverByUserId } from '../domain/userPreferences/userPreferences.ts';
import type { TextEmbedder } from '../ports/textEmbedder.ts';
import type { TextGenerator } from '../ports/textGenerator.ts';
import type { AddBlockedInboxDomainUseCase } from '../useCase/addBlockedInboxDomain.ts';
import type { AddDigestTopicUseCase } from '../useCase/addDigestTopic.ts';
import type { AddFeedSourceUseCase } from '../useCase/addFeedSource.ts';
import type { ChangeDigestTopicEnabledUseCase } from '../useCase/changeDigestTopicEnabled.ts';
import type { ChangeDigestTopicMaterialWindowUseCase } from '../useCase/changeDigestTopicMaterialWindow.ts';
import type { ChangeFeedSourceEnabledUseCase } from '../useCase/changeFeedSourceEnabled.ts';
import type { ChangeRegistrationModeUseCase } from '../useCase/changeRegistrationMode.ts';
import type { ClearNotificationsUseCase } from '../useCase/clearNotifications.ts';
import type { CreateAccountByAdminUseCase } from '../useCase/createAccountByAdmin.ts';
import type { CreateArticleUseCase } from '../useCase/createArticle.ts';
import type { CreateArticleWithBodyUseCase } from '../useCase/createArticleWithBody.ts';
import type { CreateBookmarkUseCase } from '../useCase/createBookmark.ts';
import type { CreateMuteUseCase } from '../useCase/createMute.ts';
import type { createCreatePostUseCase } from '../useCase/createPost.ts';
import type { DeleteArticleUseCase } from '../useCase/deleteArticle.ts';
import type { DeleteBookmarkUseCase } from '../useCase/deleteBookmark.ts';
import type { DeleteMuteUseCase } from '../useCase/deleteMute.ts';
import type { DeletePasskeyUseCase } from '../useCase/deletePasskey.ts';
import type { DeletePostUseCase } from '../useCase/deletePost.ts';
import type { DismissNotificationUseCase } from '../useCase/dismissNotification.ts';
import type { EditArticleUseCase } from '../useCase/editArticle.ts';
import type { EditDigestTopicUseCase } from '../useCase/editDigestTopic.ts';
import type { ExchangeTokenUseCase } from '../useCase/exchangeToken.ts';
import type { FetchRemoteContextUseCase } from '../useCase/fetchRemoteContext.ts';
import type { FetchRemoteOutboxUseCase } from '../useCase/fetchRemoteOutbox.ts';
import type { FinishPasskeyAuthenticationUseCase } from '../useCase/finishPasskeyAuthentication.ts';
import type { FinishPasskeyRegistrationUseCase } from '../useCase/finishPasskeyRegistration.ts';
import type { GetArticleForEditUseCase } from '../useCase/getArticleForEdit.ts';
import type { GetArticlesUseCase } from '../useCase/getArticles.ts';
import type { GetArticleWithThreadUseCase } from '../useCase/getArticleWithThread.ts';
import type { GetInstanceSettingsUseCase } from '../useCase/getInstanceSettings.ts';
import type { GetMediaUploadUseCase } from '../useCase/getMediaUpload.ts';
import type { GetPostInteractionsUseCase } from '../useCase/getPostInteractions.ts';
import type { GetRegistrationModeUseCase } from '../useCase/getRegistrationMode.ts';
import type { createGetTimelineUseCase } from '../useCase/getTimeline.ts';
import type { IsInstanceAdmin } from '../useCase/isInstanceAdmin.ts';
import type { IssueAuthorizationCodeUseCase } from '../useCase/issueAuthorizationCode.ts';
import type { IssueRegistrationInviteUseCase } from '../useCase/issueRegistrationInvite.ts';
import type { ListBlockedInboxDomainsUseCase } from '../useCase/listBlockedInboxDomains.ts';
import type { ListPasskeysUseCase } from '../useCase/listPasskeys.ts';
import type { ListRegistrationInvitesUseCase } from '../useCase/listRegistrationInvites.ts';
import type { ListRemoteActorFollowsUseCase } from '../useCase/listRemoteActorFollows.ts';
import type { PreviewDigestTopicsUseCase } from '../useCase/previewDigestTopics.ts';
import type { PublishArticleUseCase } from '../useCase/publishArticle.ts';
import type { RegisterOAuthApplicationUseCase } from '../useCase/registerOAuthApplication.ts';
import type { RemoveBlockedInboxDomainUseCase } from '../useCase/removeBlockedInboxDomain.ts';
import type { ResolveRemoteAccountUseCase } from '../useCase/resolveRemoteAccount.ts';
import type { ResolveRemotePostUseCase } from '../useCase/resolveRemotePost.ts';
import type { RevokeRegistrationInviteUseCase } from '../useCase/revokeRegistrationInvite.ts';
import type { RevokeTokenUseCase } from '../useCase/revokeToken.ts';
import type { SaveDigestSubscriptionUseCase } from '../useCase/saveDigestSubscription.ts';
import type { SaveMarkersUseCase } from '../useCase/saveMarkers.ts';
import type { SaveUserPreferencesUseCase } from '../useCase/saveUserPreferences.ts';
import type { SearchTimelineUseCase } from '../useCase/searchTimeline.ts';
import type { SendEmojiReactUseCase } from '../useCase/sendEmojiReact.ts';
import type { SendLikeUseCase } from '../useCase/sendLike.ts';
import type { SendReplyUseCase } from '../useCase/sendReply.ts';
import type { SendRepostUseCase } from '../useCase/sendRepost.ts';
import type { createSignInUseCase } from '../useCase/signIn.ts';
import type { SignOutUseCase } from '../useCase/signOut.ts';
import type { createSignUpUseCase } from '../useCase/signUp.ts';
import type { StartPasskeyAuthenticationUseCase } from '../useCase/startPasskeyAuthentication.ts';
import type { StartPasskeyRegistrationUseCase } from '../useCase/startPasskeyRegistration.ts';
import type { SubscribePushUseCase } from '../useCase/subscribePush.ts';
import type { SubscribeRelayUseCase } from '../useCase/subscribeRelay.ts';
import type { SummarizeTimelineUseCase } from '../useCase/summarizeTimeline.ts';
import type { TranslatePostUseCase } from '../useCase/translatePost.ts';
import type { UndoEmojiReactUseCase } from '../useCase/undoEmojiReact.ts';
import type { UndoLikeUseCase } from '../useCase/undoLike.ts';
import type { UndoRepostUseCase } from '../useCase/undoRepost.ts';
import type { UnpublishArticleUseCase } from '../useCase/unpublishArticle.ts';
import type { UpdateArticleBodyUseCase } from '../useCase/updateArticleBody.ts';
import type { UpdateInstanceSettingsUseCase } from '../useCase/updateInstanceSettings.ts';
import type { UpdateMediaDescriptionUseCase } from '../useCase/updateMediaDescription.ts';
import type { UpdatePostUseCase } from '../useCase/updatePost.ts';
import type { UpdateProfileUseCase } from '../useCase/updateProfile.ts';
import type { UploadMediaUseCase } from '../useCase/uploadMedia.ts';
import type { ValidateAuthorizationRequestUseCase } from '../useCase/validateAuthorizationRequest.ts';
import type { VerifyAccessTokenUseCase } from '../useCase/verifyAccessToken.ts';
import type { VotePollUseCase } from '../useCase/votePoll.ts';
import type { BlueskyBookmarkRuntimePorts } from './blueskyBookmark.ts';
import type { BlueskyCredentialRuntimePorts } from './blueskyCredential.ts';
import type { BlueskyModerationRuntimePorts } from './blueskyModeration.ts';
import type { BlueskyProfileRuntimePorts } from './blueskyProfile.ts';
import type { BlueskyTimelineRuntimePorts } from './blueskyTimeline.ts';
import type { WorkerReportAction } from './workerReportActions.ts';

export type WorkerRemoteActorAction = (
  input: Readonly<{
    userId: UserId;
    actorId: ActorId;
    ctx: Context<unknown>;
  }>,
) => ResultAsync<void, Readonly<{ message: string }>>;

export type WorkerBlockAction = WorkerRemoteActorAction;

export type UploadObjectStore = ReturnType<typeof createPostImageR2ObjectStore>;
export type IoriAuthRuntimePorts = Readonly<{
  signInUseCase: ReturnType<typeof createSignInUseCase>;
  signOutUseCase: SignOutUseCase;
}>;
export type IoriPasskeyRuntimePorts = Readonly<{
  startPasskeyRegistrationUseCase: StartPasskeyRegistrationUseCase;
  finishPasskeyRegistrationUseCase: FinishPasskeyRegistrationUseCase;
  startPasskeyAuthenticationUseCase: StartPasskeyAuthenticationUseCase;
  finishPasskeyAuthenticationUseCase: FinishPasskeyAuthenticationUseCase;
  listPasskeysUseCase: ListPasskeysUseCase;
  deletePasskeyUseCase: DeletePasskeyUseCase;
}>;
export type IoriOAuthRuntimePorts = Readonly<{
  registerOAuthApplicationUseCase: RegisterOAuthApplicationUseCase;
  validateAuthorizationRequestUseCase: ValidateAuthorizationRequestUseCase;
  issueAuthorizationCodeUseCase: IssueAuthorizationCodeUseCase;
  exchangeTokenUseCase: ExchangeTokenUseCase;
  revokeTokenUseCase: RevokeTokenUseCase;
  verifyAccessTokenUseCase: VerifyAccessTokenUseCase;
  oauthApplicationResolver: OAuthApplicationResolver;
  sessionResolver: SessionResolver;
}>;
export type IoriMastodonRuntimePorts = Readonly<{
  userResolver: UserResolver;
  userResolverByUsername: UserResolverByUsername;
  actorResolverByUserId: ActorResolverByUserId;
  actorResolverById: ActorResolverById;
  accountStatsResolver: AccountStatsResolverByActorId;
  instanceStatsResolver: InstanceStatsResolver;
  registrationModeResolver: RegistrationModeResolver;
  actorsResolverByFollowerId: ActorsResolverByFollowerId;
  mutedActorIdsResolverByUserId: MutedActorIdsResolverByUserId;
  timelineItemsResolverByActorIds: TimelineItemsResolverByActorIds;
  localPostsResolverByPage: LocalPostsResolverByPage;
  accountStatusItemsResolverByActorId: AccountStatusItemsResolverByActorId;
  federatedTimelineItemsResolver: FederatedTimelineItemsResolver;
  postsWithAuthorResolverByPostIds: PostsWithAuthorResolverByPostIds;
  repostResolverById: RepostResolverById;
  repostResolver: RepostResolver;
  threadResolver: ThreadResolver;
  actorIdsResolverByFollowerId: ActorIdsResolverByFollowerIdWithPagination;
  actorIdsResolverByFollowingId: ActorIdsResolverByFollowingIdWithPagination;
  actorIdResolverByAcct: ActorIdResolverByAcct;
  actorIdsResolverByMentionQuery: ActorIdsResolverByMentionQuery;
  accountRelationshipsResolverByActorIds: AccountRelationshipsResolverByActorIds;
  likedPostIdsResolverByActorIdWithPagination: LikedPostIdsResolverByActorIdWithPagination;
  bookmarkedPostIdsResolverByActorIdWithPagination: BookmarkedPostIdsResolverByActorIdWithPagination;
  mutedActorsResolverByUserIdWithPagination: MutedActorsResolverByUserIdWithPagination;
  blockedActorsResolverByUserIdWithPagination: BlockedActorsResolverByUserIdWithPagination;
  statusAssembler: StatusAssembler;
  searchTimeline: SearchTimelineUseCase;
  summarizeTimeline: SummarizeTimelineUseCase;
  translatePost: TranslatePostUseCase;
  notificationsResolverByPage: NotificationsResolverByPage;
  notificationResolverByUserIdAndId: NotificationResolverByUserIdAndId;
  notificationCountResolverSinceMarker: NotificationCountResolverSinceMarker;
  notificationIdsResolverByUserIdAndCreatedAt: NotificationIdsResolverByUserIdAndCreatedAt;
  markersResolverByUserId: MarkersResolverByUserId;
  saveMarkersUseCase: SaveMarkersUseCase;
  uploadMediaUseCase: UploadMediaUseCase;
  mediaUploadResolver: MediaUploadResolver;
  getMediaUploadUseCase: GetMediaUploadUseCase;
  updateMediaDescriptionUseCase: UpdateMediaDescriptionUseCase;
  updateProfileUseCase: UpdateProfileUseCase;
  dismissNotificationUseCase: DismissNotificationUseCase;
  clearNotificationsUseCase: ClearNotificationsUseCase;
  resolveRemoteAccountUseCase: ResolveRemoteAccountUseCase;
  resolveRemotePostUseCase: ResolveRemotePostUseCase;
}>;
export type IoriPreferencesRuntimePorts = Readonly<{
  userPreferencesResolverByUserId: UserPreferencesResolverByUserId;
  saveUserPreferencesUseCase: SaveUserPreferencesUseCase;
}>;
export type IoriDigestRuntimePorts = Readonly<{
  timelineLinkTrendsResolverByUserId: TimelineLinkTrendsResolverByUserId;
  hatenaTrendsResolverByFetchedSince: HatenaTrendsResolverByFetchedSince;
  digestSubscriptionResolverByUserId: DigestSubscriptionResolverByUserId;
  saveDigestSubscriptionUseCase: SaveDigestSubscriptionUseCase;
  digestTopicsResolverByUserId: DigestTopicsResolverByUserId;
  addDigestTopicUseCase: AddDigestTopicUseCase;
  editDigestTopicUseCase: EditDigestTopicUseCase;
  changeDigestTopicEnabledUseCase: ChangeDigestTopicEnabledUseCase;
  changeDigestTopicMaterialWindowUseCase: ChangeDigestTopicMaterialWindowUseCase;
  previewDigestTopicsUseCase: PreviewDigestTopicsUseCase;
  allFeedSourcesResolver: AllFeedSourcesResolver;
  addFeedSourceUseCase: AddFeedSourceUseCase;
  changeFeedSourceEnabledUseCase: ChangeFeedSourceEnabledUseCase;
  isInstanceAdmin: IsInstanceAdmin;
}>;
/** Bluesky の口はユーザーごとのアカウントで動くので、ログイン中のユーザーを渡して組み立てる */
type BlueskyPortsForUser<T> = Readonly<{ forUser: (userId: UserId) => Promise<T> }>;
export type IoriBlueskyTimelineRuntimePorts =
  & Readonly<{ blueskyTimelineEnabled: boolean }>
  & BlueskyPortsForUser<BlueskyTimelineRuntimePorts & Readonly<{ linked: boolean }>>;
export type IoriBlueskyModerationRuntimePorts = BlueskyPortsForUser<BlueskyModerationRuntimePorts>;
export type IoriBlueskyProfileRuntimePorts = BlueskyPortsForUser<BlueskyProfileRuntimePorts>;
export type IoriBlueskyBookmarkRuntimePorts = BlueskyPortsForUser<BlueskyBookmarkRuntimePorts>;
export type IoriBlueskyCredentialRuntimePorts = BlueskyPortsForUser<BlueskyCredentialRuntimePorts>;
export type IoriBlueskyCrosspostStatusRuntimePorts = Readonly<{
  blueskyCrosspostStatusReportResolver: BlueskyCrosspostStatusReportResolver;
  blueskyCrosspostEnabled: boolean;
}>;
export type IoriFediverseConversationsRuntimePorts = Readonly<{
  directMessagePostsResolver: DirectMessagePostsResolver;
  directMessageActorsResolverByUris: DirectMessageActorsResolverByUris;
  directMessageNotificationsReadMarker: DirectMessageNotificationsReadMarker;
  isInstanceAdmin: IsInstanceAdmin;
}>;
export type IoriTimelineRuntimePorts = Readonly<{
  getTimelineUseCase: ReturnType<typeof createGetTimelineUseCase>;
}>;
export type IoriPostingRuntimePorts = Readonly<{
  createPostUseCase: ReturnType<typeof createCreatePostUseCase>;
  remoteActorLookup: RemoteActorLookup;
}>;
export type IoriSocialActionsRuntimePorts = Readonly<{
  sendLikeUseCase: SendLikeUseCase;
  votePollUseCase: VotePollUseCase;
  undoLikeUseCase: UndoLikeUseCase;
  createBookmarkUseCase: CreateBookmarkUseCase;
  deleteBookmarkUseCase: DeleteBookmarkUseCase;
  sendRepostUseCase: SendRepostUseCase;
  undoRepostUseCase: UndoRepostUseCase;
  sendEmojiReactUseCase: SendEmojiReactUseCase;
  undoEmojiReactUseCase: UndoEmojiReactUseCase;
  fetchRemoteContextUseCase: FetchRemoteContextUseCase;
  fetchRemoteOutboxUseCase: FetchRemoteOutboxUseCase;
  getPostInteractionsUseCase: GetPostInteractionsUseCase;
  listRemoteActorFollowsUseCase: ListRemoteActorFollowsUseCase;
}>;
export type IoriArticlesRuntimePorts = Readonly<{
  getArticleWithThreadUseCase: GetArticleWithThreadUseCase;
  getArticlesUseCase: GetArticlesUseCase;
  createArticleUseCase: CreateArticleUseCase;
  createArticleWithBodyUseCase: CreateArticleWithBodyUseCase;
  updateArticleBodyUseCase: UpdateArticleBodyUseCase;
  getArticleForEditUseCase: GetArticleForEditUseCase;
  editArticleUseCase: EditArticleUseCase;
  articleBodyResolver: ArticleBodyResolver;
  publishArticleUseCase: PublishArticleUseCase;
  unpublishArticleUseCase: UnpublishArticleUseCase;
  deleteArticleUseCase: DeleteArticleUseCase;
  publishedArticlesResolver: PublishedArticlesWithAuthorResolver;
  actorResolverByUserId: ActorResolverByUserId;
  publishOgImage: (article: Article) => Promise<void>;
  deleteOgImage: (articleId: ArticleId) => Promise<void>;
}>;
export type IoriMutesRelaysRuntimePorts = Readonly<{
  createMuteUseCase: CreateMuteUseCase;
  deleteMuteUseCase: DeleteMuteUseCase;
  subscribeRelayUseCase: SubscribeRelayUseCase;
  allRelaysResolver: AllRelaysResolver;
  isInstanceAdmin: IsInstanceAdmin;
}>;
export type IoriInstanceSettingsRuntimePorts = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  getInstanceSettingsUseCase: GetInstanceSettingsUseCase;
  updateInstanceSettingsUseCase: UpdateInstanceSettingsUseCase;
  adminUsersResolver: AdminUsersResolver;
}>;
export type IoriAdminRuntimePorts = Readonly<{
  origin: string;
  getRegistrationModeUseCase: GetRegistrationModeUseCase;
  changeRegistrationModeUseCase: ChangeRegistrationModeUseCase;
  createAccountByAdminUseCase: CreateAccountByAdminUseCase;
  issueRegistrationInviteUseCase: IssueRegistrationInviteUseCase;
  listRegistrationInvitesUseCase: ListRegistrationInvitesUseCase;
  revokeRegistrationInviteUseCase: RevokeRegistrationInviteUseCase;
  addBlockedInboxDomainUseCase: AddBlockedInboxDomainUseCase;
  removeBlockedInboxDomainUseCase: RemoveBlockedInboxDomainUseCase;
  listBlockedInboxDomainsUseCase: ListBlockedInboxDomainsUseCase;
  isInstanceAdmin: IsInstanceAdmin;
}>;
export type IoriCoreRuntimePorts = Readonly<{
  signUpUseCase: ReturnType<typeof createSignUpUseCase>;
  sendReplyUseCase: SendReplyUseCase;
  updatePostUseCase: UpdatePostUseCase;
  postSourceTextResolver: PostSourceTextResolver;
  postVersionsResolver: PostVersionsResolverByPostId;
  deletePostUseCase: DeletePostUseCase;
  subscribePushUseCase: SubscribePushUseCase;
  followActor: WorkerRemoteActorAction;
  unfollowActor: WorkerRemoteActorAction;
  reportRemoteActor: WorkerReportAction;
  blockActor: WorkerBlockAction;
  unblockActor: WorkerBlockAction;
  vapidPublicKey: string | undefined;
}>;

export type IoriRuntimePorts = Readonly<{
  db: IoriD1Db;
  auth: IoriAuthRuntimePorts;
  passkey: IoriPasskeyRuntimePorts;
  oauth: IoriOAuthRuntimePorts;
  mastodon: IoriMastodonRuntimePorts;
  digest: IoriDigestRuntimePorts;
  preferences: IoriPreferencesRuntimePorts;
  blueskyTimeline: IoriBlueskyTimelineRuntimePorts;
  blueskyModeration: IoriBlueskyModerationRuntimePorts;
  blueskyProfile: IoriBlueskyProfileRuntimePorts;
  blueskyBookmark: IoriBlueskyBookmarkRuntimePorts;
  blueskyCredential: IoriBlueskyCredentialRuntimePorts;
  blueskyCrosspostStatus: IoriBlueskyCrosspostStatusRuntimePorts;
  fediverseConversations: IoriFediverseConversationsRuntimePorts;
  timeline: IoriTimelineRuntimePorts;
  posting: IoriPostingRuntimePorts;
  socialActions: IoriSocialActionsRuntimePorts;
  articles: IoriArticlesRuntimePorts;
  mutesRelays: IoriMutesRelaysRuntimePorts;
  instanceSettings: IoriInstanceSettingsRuntimePorts;
  admin: IoriAdminRuntimePorts;
  core: IoriCoreRuntimePorts;
  uploads: UploadObjectStore;
  federation: Federation<void>;
  blockedInboxDomains: readonly string[];
  textGenerator?: TextGenerator;
  textEmbedder?: TextEmbedder;
}>;

/** Worker-facing alias used to make the runtime boundary explicit. */
export type WorkerRuntimePorts = IoriRuntimePorts;
