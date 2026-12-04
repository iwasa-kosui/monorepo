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
