import { RA } from '@iwasa-kosui/result';
import { and, asc, eq, ne } from 'drizzle-orm';

import { AI_AGENT_BOT_USERNAME } from '../../../domain/aiAgentBot/aiAgentBot.ts';
import type { DigestSubscriptionsResolverByEnabled } from '../../../domain/digestSubscription/digestSubscription.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { UserId } from '../../../domain/user/userId.ts';
import type { IoriD1Db } from '../client.ts';
import { digestSubscriptionsTable, usersTable } from '../schema.ts';

export const createD1DigestSubscriptionsResolverByEnabled = (
  db: IoriD1Db,
): DigestSubscriptionsResolverByEnabled => ({
  resolve: async () => {
    const rows = await db.select({ subscription: digestSubscriptionsTable }).from(digestSubscriptionsTable)
      .innerJoin(usersTable, eq(usersTable.userId, digestSubscriptionsTable.userId))
      .where(and(eq(digestSubscriptionsTable.enabled, true), ne(usersTable.username, AI_AGENT_BOT_USERNAME)))
      .orderBy(asc(digestSubscriptionsTable.userId));
    return RA.ok(
      rows.map(({ subscription }) => ({
        userId: UserId.parseOrThrow(subscription.userId),
        enabled: subscription.enabled,
        deliveryHour: subscription.deliveryHour,
        timeZone: subscription.timeZone,
        createdAt: Instant.orThrow(subscription.createdAt.getTime()),
        updatedAt: Instant.orThrow(subscription.updatedAt.getTime()),
      })),
    );
  },
});
