import type { UndoFollowingProcessedStore } from '../../../domain/follow/follow.ts';
import type { IoriD1Db } from '../client.ts';
import { createD1FollowRemovalStore } from './followRemovalStore.ts';

export const createD1UndoFollowingProcessedStore = (db: IoriD1Db): UndoFollowingProcessedStore =>
  createD1FollowRemovalStore(db);
