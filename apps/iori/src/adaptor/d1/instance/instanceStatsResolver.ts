import { RA } from '@iwasa-kosui/result';
import { and, count, eq, gte, isNotNull, isNull, sql } from 'drizzle-orm';
import { union } from 'drizzle-orm/sqlite-core';

import type { InstanceStatsResolver } from '../../../domain/instance/instanceStats.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import type { IoriD1Db } from '../client.ts';
import {
  actorsTable,
  localActorsTable,
  localPostsTable,
  oauthAccessTokensTable,
  passkeyCredentialsTable,
  postsTable,
  remoteActorsTable,
} from '../schema.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_DAYS = 30;
const HALF_YEAR_DAYS = 180;

const uriRest = sql<string>`substr(${actorsTable.uri}, instr(${actorsTable.uri}, '://') + 3)`;
const uriHost = sql<
  string
>`CASE WHEN instr(${uriRest}, '/') = 0 THEN ${uriRest} ELSE substr(${uriRest}, 1, instr(${uriRest}, '/') - 1) END`;

export const createD1InstanceStatsResolver = (
  db: IoriD1Db,
  now: () => Instant = Instant.now,
): InstanceStatsResolver => ({
  resolve: async () => {
    const current = now();
    const since = (days: number) => new Date(current - days * DAY_MS);
    const activeUsersSince = async (days: number) => {
      const threshold = since(days);
      const activeUserIds = union(
        db.select({ userId: localPostsTable.userId }).from(localPostsTable)
          .innerJoin(postsTable, eq(postsTable.postId, localPostsTable.postId))
          .where(and(isNull(postsTable.deletedAt), gte(localPostsTable.createdAt, threshold))),
        db.select({ userId: sql<string>`${oauthAccessTokensTable.userId}`.as('userId') }).from(oauthAccessTokensTable)
          .where(and(isNotNull(oauthAccessTokensTable.userId), gte(oauthAccessTokensTable.lastUsedAt, threshold))),
        db.select({ userId: passkeyCredentialsTable.userId }).from(passkeyCredentialsTable)
          .where(gte(passkeyCredentialsTable.lastUsedAt, threshold)),
      ).as('active_user_ids');
      const [row] = await db.select({ count: count() }).from(activeUserIds);
      return Number(row?.count ?? 0);
    };
    const [users, posts, domains, activeMonth, activeHalfYear] = await Promise.all([
      db.select({ count: count() }).from(localActorsTable),
      db.select({ count: count() }).from(localPostsTable)
        .innerJoin(postsTable, eq(postsTable.postId, localPostsTable.postId))
        .where(isNull(postsTable.deletedAt)),
      db.select({ count: sql<number>`count(DISTINCT lower(${uriHost}))` }).from(remoteActorsTable)
        .innerJoin(actorsTable, eq(actorsTable.actorId, remoteActorsTable.actorId)),
      activeUsersSince(MONTH_DAYS),
      activeUsersSince(HALF_YEAR_DAYS),
    ]);
    return RA.ok({
      userCount: Number(users[0]?.count ?? 0),
      activeUserCountMonth: activeMonth,
      activeUserCountHalfYear: activeHalfYear,
      localPostCount: Number(posts[0]?.count ?? 0),
      domainCount: Number(domains[0]?.count ?? 0),
    });
  },
});
