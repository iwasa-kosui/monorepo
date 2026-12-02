import { RA } from '@iwasa-kosui/result';

import type { UserCreated, UserCreatedStore } from '../../../domain/user/createUser.ts';
import { RegistrationClosedError } from '../../../domain/user/user.ts';
import type { IoriD1Db } from '../client.ts';
import { domainEventsTable, usersTable } from '../schema.ts';

const singleAdminUniqueViolation = 'UNIQUE constraint failed: users.role';
const usernameUniqueViolation = 'UNIQUE constraint failed: users.username';

const hasErrorMessage = (error: unknown, message: string): boolean => {
  for (let current = error; current instanceof Error; current = current.cause) {
    if (current.message.includes(message)) return true;
  }
  return false;
};

export const isSingleAdminUniqueViolation = (error: unknown): boolean =>
  hasErrorMessage(error, singleAdminUniqueViolation);

export const isUsernameUniqueViolation = (error: unknown): boolean => hasErrorMessage(error, usernameUniqueViolation);

export const createD1UserCreatedStore = (db: IoriD1Db): UserCreatedStore => ({
  store: async (event: UserCreated) => {
    try {
      await db.batch([
        db.insert(usersTable).values({
          userId: event.aggregateState.id,
          username: event.aggregateState.username,
          role: event.aggregateState.role,
        }),
        db.insert(domainEventsTable).values({
          eventId: event.eventId,
          aggregateId: event.aggregateId,
          aggregateName: event.aggregateName,
          aggregateState: JSON.stringify(event.aggregateState),
          eventName: event.eventName,
          eventPayload: JSON.stringify(event.eventPayload),
          occurredAt: new Date(event.occurredAt),
        }),
      ]);
    } catch (error) {
      if (!isSingleAdminUniqueViolation(error)) throw error;
      return RA.err(RegistrationClosedError.create(event.aggregateState.username));
    }
    return RA.ok(undefined);
  },
});
