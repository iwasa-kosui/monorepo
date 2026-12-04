import { Result } from '@iwasa-kosui/result';
import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';

import { createD1Db } from '../src/adaptor/d1/client.ts';
import { createD1PluginEventCursorStore } from '../src/adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { PluginEventCursor, PluginFailure } from '../src/plugin/pluginEventCursor.ts';

const store = createD1PluginEventCursorStore(createD1Db(env.DB));
const key = { pluginId: 'alpha', handlerName: 'on-post' };

const putCursor = (confirmed: readonly [number, string]) =>
  env.DB.prepare(
    'INSERT INTO plugin_event_cursors(plugin_id, handler_name, sent_occurred_at, sent_event_id, confirmed_occurred_at, confirmed_event_id, generation, in_flight_since, consecutive_failures, updated_at) VALUES (?, ?, ?, ?, ?, ?, 3, 50, 2, 0)',
  ).bind(key.pluginId, key.handlerName, confirmed[0], confirmed[1], confirmed[0], confirmed[1]).run();

const cursorRow = () =>
  env.DB.prepare('SELECT * FROM plugin_event_cursors WHERE plugin_id = ? AND handler_name = ?')
    .bind(key.pluginId, key.handlerName).first<Record<string, unknown>>();

const failureRows = async () =>
  (await env.DB.prepare('SELECT * FROM plugin_failures').all<Record<string, unknown>>()).results;

const skipTo = async (cutoff: number) => {
  const cursor = await store.resolve(key);
  return store.skipForArchive(
    PluginFailure.skippedByArchive({
      cursor: cursor!,
      position: PluginEventCursor.cutoffPositionOf(cutoff),
      id: 'f1',
      at: 9,
    }),
  );
};

beforeEach(async () => {
  await env.DB.prepare('DELETE FROM plugin_event_cursors').run();
  await env.DB.prepare('DELETE FROM plugin_failures').run();
});

describe('advance on workerd D1', () => {
  const advance = (occurredAt: number, eventId: string) =>
    store.advance({ key, generation: 3, confirmed: { occurredAt, eventId }, at: 9 });

  it('新しい位置が確定位置より後のときだけ true を返して確定位置を進め、同じ位置と前の位置では false を返して何も更新しない', async () => {
    await putCursor([200, 'b']);
    const before = await cursorRow();

    const same = await advance(200, 'b');
    const earlier = await advance(100, 'z');
    const unchanged = await cursorRow();
    const later = await advance(200, 'c');

    expect([same, earlier, later]).toEqual([false, false, true]);
    expect(unchanged).toEqual(before);
    expect(await cursorRow()).toMatchObject({
      confirmed_occurred_at: 200,
      confirmed_event_id: 'c',
      consecutive_failures: 0,
    });
  });
});

describe('skipForArchive on workerd D1', () => {
  it('遅れたカーソルでは true を返し、カーソルの1行を更新し、plugin_failures に1行を記録する', async () => {
    await putCursor([100, 'a']);

    const skipped = await skipTo(200);

    expect(skipped).toBe(true);
    expect(await cursorRow()).toMatchObject({
      sent_occurred_at: 200,
      confirmed_occurred_at: 200,
      confirmed_event_id: '',
      generation: 4,
      in_flight_since: null,
      consecutive_failures: 0,
    });
    expect(await failureRows()).toEqual([{
      id: 'f1',
      plugin_id: 'alpha',
      handler_name: 'on-post',
      reason: 'skippedByArchive',
      skipped_from_occurred_at: 100,
      skipped_from_event_id: 'a',
      skipped_to_occurred_at: 200,
      skipped_to_event_id: '',
      recorded_at: 9,
    }]);
  });

  it('遅れていないカーソルでは false を返し、何も更新せず、何も記録しない', async () => {
    await putCursor([200, 'a']);
    const before = await cursorRow();

    const skipped = await skipTo(200);

    expect(skipped).toBe(false);
    expect(await cursorRow()).toEqual(before);
    expect(await failureRows()).toEqual([]);
  });
});

describe('skipAfterConsecutiveFailures on workerd D1', () => {
  const failureOf = (generation: number, skippedFrom: Readonly<{ occurredAt: number; eventId: string }>) =>
    Result.unsafeUnwrap(PluginFailure.skippedAfterConsecutiveFailures({
      key,
      generation,
      skippedFrom,
      skippedTo: { occurredAt: 150, eventId: 'c' },
      id: 'f1',
      at: 9,
    }));
  const skip = (generation: number, skippedFrom: Readonly<{ occurredAt: number; eventId: string }>) =>
    store.skipAfterConsecutiveFailures(failureOf(generation, skippedFrom));

  it('世代番号と確定位置が一致するときは true を返し、確定位置を進め、plugin_failures に1行を記録する', async () => {
    await putCursor([100, 'a']);

    const skipped = await skip(3, { occurredAt: 100, eventId: 'a' });

    expect(skipped).toBe(true);
    expect(await cursorRow()).toMatchObject({
      confirmed_occurred_at: 150,
      confirmed_event_id: 'c',
      generation: 3,
      consecutive_failures: 0,
    });
    expect(await failureRows()).toEqual([expect.objectContaining({
      id: 'f1',
      reason: 'skippedAfterConsecutiveFailures',
      skipped_from_event_id: 'a',
      skipped_to_event_id: 'c',
    })]);
  });

  it('世代番号か確定位置が違うときは false を返し、何も更新せず、何も記録しない', async () => {
    await putCursor([100, 'a']);
    const before = await cursorRow();

    const staleGeneration = await skip(2, { occurredAt: 100, eventId: 'a' });
    const movedPosition = await skip(3, { occurredAt: 100, eventId: 'z' });

    expect([staleGeneration, movedPosition]).toEqual([false, false]);
    expect(await cursorRow()).toEqual(before);
    expect(await failureRows()).toEqual([]);
  });

  it('飛ばした先の位置が飛ばす前の位置と同じか前のときは false を返し、確定位置を戻さず、何も記録しない', async () => {
    await putCursor([100, 'a']);
    const before = await cursorRow();
    const valid = failureOf(3, { occurredAt: 100, eventId: 'a' });

    const same = await store.skipAfterConsecutiveFailures({ ...valid, skippedTo: valid.skippedFrom });
    const earlier = await store.skipAfterConsecutiveFailures({ ...valid, skippedTo: { occurredAt: 50, eventId: 'z' } });

    expect([same, earlier]).toEqual([false, false]);
    expect(await cursorRow()).toEqual(before);
    expect(await failureRows()).toEqual([]);
  });
});
