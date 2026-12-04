import { and, asc, desc, eq, inArray, isNull, lt, sql } from 'drizzle-orm';

import type {
  PluginEventCursor,
  PluginEventCursorKey,
  PluginEventCursorStore,
  PluginEventSource,
} from '../../../plugin/pluginEventCursor.ts';
import type { IoriD1Db } from '../client.ts';
import { idsJson } from '../idsJson.ts';
import { runBatchChanges } from '../runBatch.ts';
import { domainEventsTable, pluginEventCursorsTable, pluginFailuresTable } from '../schema.ts';

const table = pluginEventCursorsTable;

const matches = (key: PluginEventCursorKey, generation: number) =>
  and(eq(table.pluginId, key.pluginId), eq(table.handlerName, key.handlerName), eq(table.generation, generation));

const toCursor = (row: typeof table.$inferSelect): PluginEventCursor => ({
  pluginId: row.pluginId,
  handlerName: row.handlerName,
  sent: { occurredAt: row.sentOccurredAt.getTime(), eventId: row.sentEventId },
  confirmed: { occurredAt: row.confirmedOccurredAt.getTime(), eventId: row.confirmedEventId },
  generation: row.generation,
  inFlightSince: row.inFlightSince?.getTime(),
  consecutiveFailures: row.consecutiveFailures,
});

export const createD1PluginEventCursorStore = (db: IoriD1Db): PluginEventCursorStore => ({
  resolveAll: async () => (await db.select().from(table)).map(toCursor),
  resolve: async (key) => {
    const [row] = await db.select().from(table)
      .where(and(eq(table.pluginId, key.pluginId), eq(table.handlerName, key.handlerName)));
    return row === undefined ? undefined : toCursor(row);
  },
  create: async (cursor, at) => {
    await db.insert(table).values({
      pluginId: cursor.pluginId,
      handlerName: cursor.handlerName,
      sentOccurredAt: new Date(cursor.sent.occurredAt),
      sentEventId: cursor.sent.eventId,
      confirmedOccurredAt: new Date(cursor.confirmed.occurredAt),
      confirmedEventId: cursor.confirmed.eventId,
      generation: cursor.generation,
      inFlightSince: cursor.inFlightSince === undefined ? null : new Date(cursor.inFlightSince),
      consecutiveFailures: cursor.consecutiveFailures,
      updatedAt: new Date(at),
    }).onConflictDoNothing();
  },
  remove: async (key) => {
    await db.delete(table).where(and(eq(table.pluginId, key.pluginId), eq(table.handlerName, key.handlerName)));
  },
  markSent: async ({ key, generation, sent, at }) => {
    const [row] = await db.update(table)
      .set({
        generation: sql`${table.generation} + 1`,
        sentOccurredAt: new Date(sent.occurredAt),
        sentEventId: sent.eventId,
        inFlightSince: new Date(at),
        updatedAt: new Date(at),
      })
      .where(and(matches(key, generation), isNull(table.inFlightSince)))
      .returning({ generation: table.generation });
    return row?.generation;
  },
  skipTo: async ({ key, generation, position, at }) => {
    const rows = await db.update(table)
      .set({
        sentOccurredAt: new Date(position.occurredAt),
        sentEventId: position.eventId,
        confirmedOccurredAt: new Date(position.occurredAt),
        confirmedEventId: position.eventId,
        updatedAt: new Date(at),
      })
      .where(and(matches(key, generation), isNull(table.inFlightSince)))
      .returning({ pluginId: table.pluginId });
    return rows.length > 0;
  },
  rewind: async ({ key, generation, at }) => {
    const rows = await db.update(table)
      .set({
        generation: sql`${table.generation} + 1`,
        sentOccurredAt: sql`${table.confirmedOccurredAt}`,
        sentEventId: sql`${table.confirmedEventId}`,
        inFlightSince: null,
        updatedAt: new Date(at),
      })
      .where(matches(key, generation))
      .returning({ pluginId: table.pluginId });
    return rows.length > 0;
  },
  advance: async ({ key, generation, confirmed, at }) => {
    const rows = await db.update(table)
      .set({
        confirmedOccurredAt: new Date(confirmed.occurredAt),
        confirmedEventId: confirmed.eventId,
        consecutiveFailures: 0,
        updatedAt: new Date(at),
      })
      .where(and(
        matches(key, generation),
        sql`(${table.confirmedOccurredAt}, ${table.confirmedEventId}) < (${confirmed.occurredAt}, ${confirmed.eventId})`,
      ))
      .returning({ pluginId: table.pluginId });
    return rows.length > 0;
  },
  recordFailure: async ({ key, generation, at }) => {
    const [row] = await db.update(table)
      .set({ consecutiveFailures: sql`${table.consecutiveFailures} + 1`, updatedAt: new Date(at) })
      .where(matches(key, generation))
      .returning({ consecutiveFailures: table.consecutiveFailures });
    return row?.consecutiveFailures;
  },
  finish: async ({ key, generation, at }) => {
    await db.update(table)
      .set({
        sentOccurredAt: sql`${table.confirmedOccurredAt}`,
        sentEventId: sql`${table.confirmedEventId}`,
        inFlightSince: null,
        updatedAt: new Date(at),
      })
      .where(matches(key, generation));
  },
  skipForArchive: async (failure) => {
    const { skippedTo } = failure;
    const isBehind = and(
      eq(table.pluginId, failure.pluginId),
      eq(table.handlerName, failure.handlerName),
      sql`(${table.confirmedOccurredAt}, ${table.confirmedEventId}) < (${skippedTo.occurredAt}, ${skippedTo.eventId})`,
    );
    const [, updated] = await runBatchChanges(db, [
      db.insert(pluginFailuresTable).select(sql`
        select
          ${failure.id}, ${table.pluginId}, ${table.handlerName}, ${failure.reason},
          ${table.confirmedOccurredAt}, ${table.confirmedEventId}, ${skippedTo.occurredAt}, ${skippedTo.eventId},
          ${failure.recordedAt}
        from ${table}
        where ${isBehind}
      `),
      db.update(table)
        .set({
          sentOccurredAt: new Date(skippedTo.occurredAt),
          sentEventId: skippedTo.eventId,
          confirmedOccurredAt: new Date(skippedTo.occurredAt),
          confirmedEventId: skippedTo.eventId,
          generation: sql`${table.generation} + 1`,
          inFlightSince: null,
          consecutiveFailures: 0,
          updatedAt: new Date(failure.recordedAt),
        })
        .where(isBehind),
    ]);
    return (updated ?? 0) > 0;
  },
  skipAfterConsecutiveFailures: async (failure) => {
    const { skippedFrom, skippedTo } = failure;
    const isCurrent = and(
      matches(failure, failure.generation),
      sql`(${table.confirmedOccurredAt}, ${table.confirmedEventId}) = (${skippedFrom.occurredAt}, ${skippedFrom.eventId})`,
      sql`(${skippedTo.occurredAt}, ${skippedTo.eventId}) > (${skippedFrom.occurredAt}, ${skippedFrom.eventId})`,
    );
    const [, updated] = await runBatchChanges(db, [
      db.insert(pluginFailuresTable).select(sql`
        select
          ${failure.id}, ${table.pluginId}, ${table.handlerName}, ${failure.reason},
          ${skippedFrom.occurredAt}, ${skippedFrom.eventId}, ${skippedTo.occurredAt}, ${skippedTo.eventId},
          ${failure.recordedAt}
        from ${table}
        where ${isCurrent}
      `),
      db.update(table)
        .set({
          confirmedOccurredAt: new Date(skippedTo.occurredAt),
          confirmedEventId: skippedTo.eventId,
          consecutiveFailures: 0,
          updatedAt: new Date(failure.recordedAt),
        })
        .where(isCurrent),
    ]);
    return (updated ?? 0) > 0;
  },
});

const eventColumns = {
  eventId: domainEventsTable.eventId,
  aggregateId: domainEventsTable.aggregateId,
  eventName: domainEventsTable.eventName,
  eventPayload: domainEventsTable.eventPayload,
  occurredAt: domainEventsTable.occurredAt,
};

const toRecord = (
  row: {
    eventId: string;
    aggregateId: string;
    eventName: string;
    eventPayload: string | null;
    occurredAt: Date;
  },
) => ({
  eventId: row.eventId,
  aggregateId: row.aggregateId,
  eventName: row.eventName,
  eventPayload: row.eventPayload,
  occurredAt: row.occurredAt.getTime(),
});

export const createD1PluginEventSource = (db: IoriD1Db): PluginEventSource => ({
  latestPosition: async () => {
    const [row] = await db.select({ occurredAt: domainEventsTable.occurredAt, eventId: domainEventsTable.eventId })
      .from(domainEventsTable)
      .orderBy(desc(domainEventsTable.occurredAt), desc(domainEventsTable.eventId))
      .limit(1);
    return row === undefined ? undefined : { occurredAt: row.occurredAt.getTime(), eventId: row.eventId };
  },
  readAfter: async ({ after, occurredBefore, eventNames, limit }) => {
    if (eventNames.length === 0) return [];
    const rows = await db.select({ occurredAt: domainEventsTable.occurredAt, eventId: domainEventsTable.eventId })
      .from(domainEventsTable)
      .where(and(
        sql`(${domainEventsTable.occurredAt}, ${domainEventsTable.eventId}) > (${after.occurredAt}, ${after.eventId})`,
        lt(domainEventsTable.occurredAt, new Date(occurredBefore)),
        inArray(domainEventsTable.eventName, [...eventNames]),
      ))
      .orderBy(asc(domainEventsTable.occurredAt), asc(domainEventsTable.eventId))
      .limit(limit);
    return rows.map((row) => ({ occurredAt: row.occurredAt.getTime(), eventId: row.eventId }));
  },
  readByIds: async (eventIds) => {
    if (eventIds.length === 0) return [];
    const rows = await db.select(eventColumns).from(domainEventsTable)
      .where(inArray(domainEventsTable.eventId, sql`(select value from json_each(${idsJson(eventIds)}))`))
      .orderBy(asc(domainEventsTable.occurredAt), asc(domainEventsTable.eventId));
    return rows.map(toRecord);
  },
});
