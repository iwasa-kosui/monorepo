import { RA } from '@iwasa-kosui/result';
import { desc, eq, type SQL } from 'drizzle-orm';

import { Instant } from '../../../domain/instant/instant.ts';
import type { InviteId } from '../../../domain/registration/inviteId.ts';
import type { InviteTokenHash } from '../../../domain/registration/inviteToken.ts';
import {
  RegistrationInvite,
  type RegistrationInviteResolver,
  type RegistrationInviteResolverByTokenHash,
  type RegistrationInvitesResolver,
} from '../../../domain/registration/registrationInvite.ts';
import { Username } from '../../../domain/user/username.ts';
import type { IoriD1Db } from '../client.ts';
import { registrationInviteRedemptionsTable, registrationInvitesTable, usersTable } from '../schema.ts';

type InviteRow = typeof registrationInvitesTable.$inferSelect;
type RedemptionRow = Pick<typeof registrationInviteRedemptionsTable.$inferSelect, 'userId' | 'redeemedAt'>;

const toInvite = (row: InviteRow, redemption: RedemptionRow | null): RegistrationInvite =>
  RegistrationInvite.orThrow({
    id: row.id,
    createdBy: row.createdBy,
    createdAt: Instant.orThrow(row.createdAt.getTime()),
    expiresAt: Instant.orThrow(row.expiresAt.getTime()),
    revokedAt: row.revokedAt === null ? null : Instant.orThrow(row.revokedAt.getTime()),
    redemption: redemption === null
      ? null
      : { userId: redemption.userId, redeemedAt: Instant.orThrow(redemption.redeemedAt.getTime()) },
  });

const resolveWhere = async (
  db: IoriD1Db,
  where: SQL,
): Promise<RegistrationInvite | undefined> => {
  const [row] = await db
    .select({
      invite: registrationInvitesTable,
      userId: registrationInviteRedemptionsTable.userId,
      redeemedAt: registrationInviteRedemptionsTable.redeemedAt,
    })
    .from(registrationInvitesTable)
    .leftJoin(
      registrationInviteRedemptionsTable,
      eq(registrationInviteRedemptionsTable.inviteId, registrationInvitesTable.id),
    )
    .where(where)
    .limit(1);
  if (row === undefined) return undefined;
  return toInvite(
    row.invite,
    row.userId === null || row.redeemedAt === null ? null : { userId: row.userId, redeemedAt: row.redeemedAt },
  );
};

export const createD1RegistrationInviteResolver = (db: IoriD1Db): RegistrationInviteResolver => ({
  resolve: async (inviteId: InviteId) => RA.ok(await resolveWhere(db, eq(registrationInvitesTable.id, inviteId))),
});

export const createD1RegistrationInviteResolverByTokenHash = (
  db: IoriD1Db,
): RegistrationInviteResolverByTokenHash => ({
  resolve: async (tokenHash: InviteTokenHash) =>
    RA.ok(await resolveWhere(db, eq(registrationInvitesTable.tokenHash, tokenHash))),
});

export const createD1RegistrationInvitesResolver = (db: IoriD1Db): RegistrationInvitesResolver => ({
  resolve: async ({ limit }) => {
    const rows = await db
      .select({
        invite: registrationInvitesTable,
        userId: registrationInviteRedemptionsTable.userId,
        redeemedAt: registrationInviteRedemptionsTable.redeemedAt,
        username: usersTable.username,
      })
      .from(registrationInvitesTable)
      .leftJoin(
        registrationInviteRedemptionsTable,
        eq(registrationInviteRedemptionsTable.inviteId, registrationInvitesTable.id),
      )
      .leftJoin(usersTable, eq(usersTable.userId, registrationInviteRedemptionsTable.userId))
      .orderBy(desc(registrationInvitesTable.createdAt), desc(registrationInvitesTable.id))
      .limit(limit);
    return RA.ok(rows.map((row) => ({
      invite: toInvite(
        row.invite,
        row.userId === null || row.redeemedAt === null ? null : { userId: row.userId, redeemedAt: row.redeemedAt },
      ),
      redeemedByUsername: row.username === null ? undefined : Username.orThrow(row.username),
    })));
  },
});
