import type { FollowRejectedStore } from '../../../domain/follow/follow.ts';
import type { IoriD1Db } from '../client.ts';
import { createD1FollowRemovalStore } from './followRemovalStore.ts';

export const createD1FollowRejectedStore = (db: IoriD1Db): FollowRejectedStore => createD1FollowRemovalStore(db);
