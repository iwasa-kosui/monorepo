import type { FollowRemovedByBlockStore } from '../../../domain/follow/follow.ts';
import type { IoriD1Db } from '../client.ts';
import { createD1FollowRemovalStore } from './followRemovalStore.ts';

export const createD1FollowRemovedByBlockStore = (db: IoriD1Db): FollowRemovedByBlockStore =>
  createD1FollowRemovalStore(db);
