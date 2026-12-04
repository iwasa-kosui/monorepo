import { RA } from '@iwasa-kosui/result';
import { describe, expect, it, vi } from 'vitest';

import { ActorId } from '../domain/actor/actorId.ts';
import type { LocalActor } from '../domain/actor/localActor.ts';
import type { User } from '../domain/user/user.ts';
import { UserId } from '../domain/user/userId.ts';
import type { Username } from '../domain/user/username.ts';
import { createWorkerFollowActions } from './workerCoreUseCases.ts';

describe('createWorkerFollowActions の unfollowActorByBlock', () => {
  it('相手がローカルのアクターなら、エラーにして、どのイベントも書かない', async () => {
    const userId = UserId.generate();
    const blocker: LocalActor = {
      id: ActorId.generate(),
      userId,
      uri: 'https://blog.test/users/kosui',
      inboxUrl: 'https://blog.test/users/kosui/inbox',
      type: 'local',
    };
    const other: LocalActor = {
      id: ActorId.generate(),
      userId: UserId.generate(),
      uri: 'https://blog.test/users/other',
      inboxUrl: 'https://blog.test/users/other/inbox',
      type: 'local',
    };
    const user: User = { id: userId, username: 'kosui' as Username, role: 'member' };
    const undoFollowingProcessedStore = { store: vi.fn(() => RA.ok(undefined)) };
    const followRemovedByBlockStore = { store: vi.fn(() => RA.ok(undefined)) };
    const acceptUnfollowUseCase = { run: vi.fn(() => RA.ok(undefined)) };
    const actions = createWorkerFollowActions({
      userResolver: { resolve: vi.fn(() => RA.ok(user)) },
      actorResolverByUserId: { resolve: vi.fn(() => RA.ok(blocker)) },
      actorResolverById: { resolve: vi.fn(() => RA.ok(other)) },
      undoFollowingProcessedStore,
      followRemovedByBlockStore,
      acceptUnfollowUseCase,
    } as never);

    const result = await actions.unfollowActorByBlock({ userId, actorId: other.id, ctx: {} as never });

    expect(result.ok).toBe(false);
    expect(undoFollowingProcessedStore.store).not.toHaveBeenCalled();
    expect(followRemovedByBlockStore.store).not.toHaveBeenCalled();
    expect(acceptUnfollowUseCase.run).not.toHaveBeenCalled();
  });
});
