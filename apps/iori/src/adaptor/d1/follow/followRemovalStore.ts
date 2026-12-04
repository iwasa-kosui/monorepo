import { RA } from '@iwasa-kosui/result';
import { and, eq } from 'drizzle-orm';

import type { Agg } from '../../../domain/aggregate/index.ts';
import type { FollowRejected, FollowRemovedByBlock, UndoFollowingProcessed } from '../../../domain/follow/follow.ts';
import type { IoriD1Db } from '../client.ts';
import { toD1DomainEventRow } from '../eventRow.ts';
import { fromD1 } from '../query.ts';
import { runBatch } from '../runBatch.ts';
import { domainEventsTable, followsTable } from '../schema.ts';

export const createD1FollowRemovalStore = <E extends FollowRejected | UndoFollowingProcessed | FollowRemovedByBlock>(
  db: IoriD1Db,
): Agg.Store<E> => ({
  store: (...events) =>
    RA.flow(
      fromD1(() =>
        runBatch(
          db,
          events.flatMap((event) => [
            db.delete(followsTable).where(
              and(
                eq(followsTable.followerId, event.eventPayload.followerId),
                eq(followsTable.followingId, event.eventPayload.followingId),
              ),
            ),
            db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
          ]),
        )
      ),
      RA.mapErr((error): never => {
        throw error;
      }),
    ),
});
