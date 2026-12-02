import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import { ActorId } from '../../../domain/actor/actorId.ts';
import type { LocalFollowerActorIdsResolverByActorUri } from '../../../domain/follow/follow.ts';
import type { IoriD1Db } from '../client.ts';
import { actorsTable, followsTable, localActorsTable } from '../schema.ts';

export const createD1LocalFollowerActorIdsResolverByActorUri = (
  db: IoriD1Db,
): LocalFollowerActorIdsResolverByActorUri => ({
  resolve: async ({ actorUri }) => {
    const rows = await db.select({ followerId: followsTable.followerId }).from(followsTable)
      .innerJoin(actorsTable, eq(actorsTable.actorId, followsTable.followingId))
      .innerJoin(localActorsTable, eq(localActorsTable.actorId, followsTable.followerId))
      .where(eq(actorsTable.uri, actorUri))
      .orderBy(followsTable.followerId);
    return RA.ok(rows.map((row) => ActorId.orThrow(row.followerId)));
  },
});
