import type { createSqliteD1Fixture } from './sqliteFixture.ts';

type Fixture = ReturnType<typeof createSqliteD1Fixture>;

export type CursorRow = Readonly<{
  sent_occurred_at: number;
  sent_event_id: string;
  confirmed_occurred_at: number;
  confirmed_event_id: string;
  generation: number;
  in_flight_since: number | null;
  consecutive_failures: number;
}>;

export const createPluginEventSeed = ({ sqlite }: Fixture) => {
  const addEvent = (
    input: Readonly<
      { eventId: string; aggregateId?: string; eventName?: string; eventPayload?: string; occurredAt: number }
    >,
  ) =>
    sqlite.prepare(
      'INSERT INTO domain_events(eventId, aggregateId, aggregateName, aggregateState, eventName, eventPayload, occurredAt) VALUES (?, ?, ?, NULL, ?, ?, ?)',
    ).run(
      input.eventId,
      input.aggregateId ?? input.eventId,
      'post',
      input.eventName ?? 'post.created',
      input.eventPayload ?? null,
      input.occurredAt,
    );

  const putCursor = (
    pluginId: string,
    handlerName: string,
    columns: Readonly<{
      sent: readonly [occurredAt: number, eventId: string];
      confirmed: readonly [occurredAt: number, eventId: string];
      generation?: number;
      inFlightSince?: number;
      failures?: number;
    }>,
  ) =>
    sqlite.prepare(
      'INSERT INTO plugin_event_cursors(plugin_id, handler_name, sent_occurred_at, sent_event_id, confirmed_occurred_at, confirmed_event_id, generation, in_flight_since, consecutive_failures, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
    ).run(
      pluginId,
      handlerName,
      columns.sent[0],
      columns.sent[1],
      columns.confirmed[0],
      columns.confirmed[1],
      columns.generation ?? 0,
      columns.inFlightSince ?? null,
      columns.failures ?? 0,
    );

  const cursor = (pluginId: string, handlerName: string) =>
    sqlite.prepare('SELECT * FROM plugin_event_cursors WHERE plugin_id = ? AND handler_name = ?')
      .get(pluginId, handlerName) as CursorRow | undefined;

  const failureIds = () =>
    (sqlite.prepare('SELECT id FROM plugin_failures ORDER BY id').all() as { id: string }[]).map((row) => row.id);

  return { addEvent, putCursor, cursor, failureIds };
};
