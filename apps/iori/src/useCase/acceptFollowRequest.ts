import { RA } from '@iwasa-kosui/result';

import type { PushPayload, WebPushSender } from '../adaptor/webPush/webPush.ts';
import type { Actor, ActorResolverByUri, ActorResolverByUserId } from '../domain/actor/actor.ts';
import type { LocalActor } from '../domain/actor/localActor.ts';
import { RemoteActor, type RemoteActorCreatedStore, type RemoteActorProfile } from '../domain/actor/remoteActor.ts';
import type { LogoUriUpdatedStore } from '../domain/actor/updateLogoUri.ts';
import type { RemoteActorProfileUpdatedStore } from '../domain/actor/updateProfile.ts';
import type { BlockResolver } from '../domain/block/block.ts';
import { Follow, type FollowRequestedAndAcceptedStore, type FollowResolver } from '../domain/follow/follow.ts';
import { Instant } from '../domain/instant/instant.ts';
import {
  type FollowNotification,
  type FollowNotificationCreatedStore,
  Notification,
} from '../domain/notification/notification.ts';
import { NotificationId } from '../domain/notification/notificationId.ts';
import type { PushSubscriptionsResolverByUserId } from '../domain/pushSubscription/pushSubscription.ts';
import { UserNotFoundError } from '../domain/user/user.ts';
import type { Username } from '../domain/user/username.ts';
import type { UserResolverByUsername } from './../domain/user/user.ts';
import { isBlockedBy } from './helper/isBlockedBy.ts';
import { upsertRemoteActor } from './helper/upsertRemoteActor.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{
  username: Username;
  follower: Pick<RemoteActor, 'uri' | 'inboxUrl' | 'url' | 'username'> & { profile?: RemoteActorProfile };
}>;

type Ok = Follow;
type Err = UserNotFoundError;

type CreateUserUseCase = UseCase<
  Input,
  Ok,
  Err
>;

type Deps = Readonly<{
  actorResolverByUri: ActorResolverByUri;
  actorResolverByUserId: ActorResolverByUserId;
  userResolverByUsername: UserResolverByUsername;
  remoteActorCreatedStore: RemoteActorCreatedStore;
  logoUriUpdatedStore: LogoUriUpdatedStore;
  remoteActorProfileUpdatedStore?: RemoteActorProfileUpdatedStore;
  followRequestedAndAcceptedStore: FollowRequestedAndAcceptedStore;
  followResolver: FollowResolver;
  followNotificationCreatedStore: FollowNotificationCreatedStore;
  pushSubscriptionsResolver: PushSubscriptionsResolverByUserId;
  webPushSender: WebPushSender;
  blockResolver?: BlockResolver;
}>;

const isLocalActor = (actor: Actor): actor is LocalActor => actor.type === 'local';

const create = ({
  followRequestedAndAcceptedStore,
  followResolver,
  userResolverByUsername,
  remoteActorCreatedStore,
  logoUriUpdatedStore,
  remoteActorProfileUpdatedStore,
  actorResolverByUserId,
  actorResolverByUri,
  followNotificationCreatedStore,
  pushSubscriptionsResolver,
  webPushSender,
  blockResolver,
}: Deps): CreateUserUseCase => {
  const run = async (input: Input) => {
    const now = Instant.now();

    return RA.flow(
      RA.ok(input),
      RA.andBind('followingActor', ({ username }) =>
        RA.flow(
          userResolverByUsername.resolve(username),
          RA.andThen((user): RA<Actor | undefined, UserNotFoundError> => {
            if (!user) {
              return RA.err(UserNotFoundError.create({ username }));
            }
            return actorResolverByUserId.resolve(user.id);
          }),
          RA.andThen((actor) => {
            if (!actor) {
              return RA.err(UserNotFoundError.create({ username }));
            }
            return RA.ok(actor);
          }),
        )),
      RA.andBind('followerActor', ({ follower }) =>
        upsertRemoteActor({
          now,
          remoteActorCreatedStore,
          logoUriUpdatedStore,
          remoteActorProfileUpdatedStore,
          actorResolverByUri,
        })(follower)),
      RA.andThen(({ username, followingActor, followerActor }) => {
        if (!followingActor) {
          return RA.err(UserNotFoundError.create({ username }));
        }
        return RA.ok({
          followerActor,
          followingActor,
        });
      }),
      RA.andBind('existingFollow', ({ followerActor, followingActor }) =>
        followResolver.resolve({
          followerId: followerActor.id,
          followingId: followingActor.id,
        })),
      RA.andBind('isNewFollow', ({ existingFollow }) => RA.ok(!existingFollow)),
      RA.andThen(({ followerActor, followingActor, existingFollow, isNewFollow }) => {
        if (existingFollow) {
          return RA.ok({ follow: existingFollow, followerActor, followingActor, isNewFollow });
        }
        const pair = { followerId: followerActor.id, followingId: followingActor.id };
        const followRequested = Follow.requestFollow(pair, now);
        const followCreated = Follow.acceptFollow(pair, Instant.addDuration(now, 1));
        return RA.flow(
          RA.ok({ follow: followCreated.aggregateState, followerActor, followingActor, isNewFollow }),
          RA.andThrough(() => followRequestedAndAcceptedStore.store(followRequested, followCreated)),
        );
      }),
      RA.andBind('notifiable', async ({ followingActor, followerActor, isNewFollow }) =>
        RA.ok(
          isNewFollow && isLocalActor(followingActor)
            && !(await isBlockedBy(blockResolver, followingActor.userId, followerActor.id)),
        )),
      // フォロー通知を作成（新規フォローかつローカルアクターの場合のみ）
      RA.andThrough(({ followingActor, followerActor, notifiable }) => {
        if (!notifiable || !isLocalActor(followingActor)) {
          return RA.ok(undefined);
        }
        const notificationId = NotificationId.generate();
        const notification: FollowNotification = {
          type: 'follow',
          notificationId,
          recipientUserId: followingActor.userId,
          isRead: false,
          followerActorId: followerActor.id,
        };
        const event = Notification.createFollowNotification(notification, now);
        return followNotificationCreatedStore.store(event);
      }),
      // Web Push通知を送信（新規フォローかつローカルアクターの場合のみ）
      RA.andThrough(({ followingActor, followerActor, notifiable }) => {
        if (!notifiable || !isLocalActor(followingActor)) {
          return RA.ok(undefined);
        }
        const followerName = followerActor.type === 'remote' && followerActor.username
          ? followerActor.username
          : 'Someone';
        const payload: PushPayload = {
          title: 'New Follower',
          body: `${followerName} started following you`,
          url: '/notifications',
        };
        return RA.flow(
          pushSubscriptionsResolver.resolve(followingActor.userId),
          RA.andThen(async (subscriptions) => {
            for (const subscription of subscriptions) {
              await webPushSender.send(subscription, payload);
            }
            return RA.ok(undefined);
          }),
        );
      }),
      RA.map(({ follow }) => follow),
    );
  };

  return { run };
};

export const AcceptFollowRequestUseCase = {
  create,
} as const;
