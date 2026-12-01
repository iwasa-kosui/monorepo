import { RA } from '@iwasa-kosui/result';

import type { LocalAccountRegistered, LocalAccountRegisteredStore } from '../../../domain/user/registerLocalAccount.ts';
import { RegistrationClosedError, UsernameAlreadyTakenError } from '../../../domain/user/user.ts';
import type { IoriD1Db } from '../client.ts';
import { runBatch } from '../runBatch.ts';
import { actorsTable, domainEventsTable, localActorsTable, userPasswordsTable, usersTable } from '../schema.ts';
import { isSingleAdminUniqueViolation, isUsernameUniqueViolation } from './userCreatedStore.ts';

const toEventRow = (
  event: Readonly<{
    eventId: string;
    aggregateId: string;
    aggregateName: string;
    aggregateState: unknown;
    eventName: string;
    eventPayload: unknown;
    occurredAt: number;
  }>,
) => ({
  eventId: event.eventId,
  aggregateId: event.aggregateId,
  aggregateName: event.aggregateName,
  aggregateState: JSON.stringify(event.aggregateState),
  eventName: event.eventName,
  eventPayload: JSON.stringify(event.eventPayload),
  occurredAt: new Date(event.occurredAt),
});

export const localAccountStatements = (db: IoriD1Db, registered: LocalAccountRegistered) => {
  const { userCreated, userPasswordSet, localActorCreated } = registered;
  const user = userCreated.aggregateState;
  const { hashedPassword } = userPasswordSet.aggregateState;
  const actor = localActorCreated.aggregateState;
  return [
    db.insert(usersTable).values({ userId: user.id, username: user.username, role: user.role }),
    db.insert(domainEventsTable).values(toEventRow(userCreated)),
    db.insert(userPasswordsTable).values({
      userId: user.id,
      algorithm: hashedPassword.algorithm,
      parallelism: hashedPassword.parallelism,
      tagLength: hashedPassword.tagLength,
      memory: hashedPassword.memory,
      passes: hashedPassword.passes,
      nonceHex: hashedPassword.nonceHex,
      tagHex: hashedPassword.tagHex,
    }),
    db.insert(domainEventsTable).values(toEventRow(userPasswordSet)),
    db.insert(actorsTable).values({
      actorId: localActorCreated.aggregateId,
      uri: actor.uri,
      inboxUrl: actor.inboxUrl,
      type: actor.type,
      logoUri: actor.logoUri,
    }),
    db.insert(localActorsTable).values({ actorId: localActorCreated.aggregateId, userId: actor.userId }),
    db.insert(domainEventsTable).values(toEventRow(localActorCreated)),
  ];
};

export const createD1LocalAccountRegisteredStore = (db: IoriD1Db): LocalAccountRegisteredStore => ({
  store: async (registered) => {
    try {
      await runBatch(db, localAccountStatements(db, registered));
    } catch (error) {
      const { username } = registered.userCreated.aggregateState;
      if (isSingleAdminUniqueViolation(error)) return RA.err(RegistrationClosedError.create(username));
      if (isUsernameUniqueViolation(error)) return RA.err(UsernameAlreadyTakenError.create(username));
      throw error;
    }
    return RA.ok(undefined);
  },
});
