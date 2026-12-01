import { RA } from '@iwasa-kosui/result';
import { asc, eq } from 'drizzle-orm';

import type { AdminExistsResolver, AdminUsersResolver } from '../../../domain/user/user.ts';
import type { IoriD1Db } from '../client.ts';
import { fromD1 } from '../query.ts';
import { usersTable } from '../schema.ts';
import { toUser } from './userResolver.ts';

export const createD1AdminUsersResolver = (db: IoriD1Db): AdminUsersResolver => ({
  resolve: () =>
    RA.flow(
      fromD1(async () => {
        const rows = await db.select().from(usersTable).where(eq(usersTable.role, 'admin')).orderBy(
          asc(usersTable.userId),
        );
        return rows.map(toUser);
      }),
      RA.mapErr((error): never => {
        throw error;
      }),
    ),
});

export const createD1AdminExistsResolver = (db: IoriD1Db): AdminExistsResolver => ({
  resolve: () =>
    RA.flow(
      fromD1(async () => {
        const rows = await db.select({ userId: usersTable.userId }).from(usersTable).where(
          eq(usersTable.role, 'admin'),
        ).limit(1);
        return rows.length > 0;
      }),
      RA.mapErr((error): never => {
        throw error;
      }),
    ),
});
