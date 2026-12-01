import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import type { UserResolverByUsername } from '../../../domain/user/user.ts';
import type { IoriD1Db } from '../client.ts';
import { fromD1 } from '../query.ts';
import { usersTable } from '../schema.ts';
import { toUser } from './userResolver.ts';

export const createD1UserResolverByUsername = (db: IoriD1Db): UserResolverByUsername => ({
  resolve: (username) =>
    RA.flow(
      fromD1(async () => {
        const [row, ...rest] = await db.select().from(usersTable).where(eq(usersTable.username, username));
        if (!row) {
          return undefined;
        }
        if (rest.length > 0) {
          throw new Error(`Multiple users found with the same username: ${username}`);
        }
        return toUser(row);
      }),
      RA.mapErr((error): never => {
        throw error;
      }),
    ),
});
