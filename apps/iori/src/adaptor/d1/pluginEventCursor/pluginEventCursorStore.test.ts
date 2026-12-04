import { Result } from '@iwasa-kosui/result';
import { afterEach, describe, expect, it } from 'vitest';

import { PluginEventCursor, PluginFailure } from '../../../plugin/pluginEventCursor.ts';
import { createPluginEventSeed } from '../__tests__/pluginEventSeed.ts';
import { createSqliteD1Fixture } from '../__tests__/sqliteFixture.ts';
import { createD1PluginEventCursorStore, createD1PluginEventSource } from './pluginEventCursorStore.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  return {
    seed: createPluginEventSeed(fixture),
    sqlite: fixture.sqlite,
    store: createD1PluginEventCursorStore(fixture.db),
    source: createD1PluginEventSource(fixture.db),
  };
};

const key = { pluginId: 'alpha', handlerName: 'on-post' };

describe('プラグインのイベントのカーソルのストア', () => {
  it('世代番号が違う呼び出しは、確定位置・連続失敗回数・処理中の状態を書き換えず、失敗を知らせる', async () => {
    const { seed, store } = setup();
    seed.putCursor('alpha', 'on-post', {
      sent: [200, 'b'],
      confirmed: [100, 'a'],
      generation: 3,
      inFlightSince: 50,
      failures: 2,
    });
    const before = seed.cursor('alpha', 'on-post');

    const advanced = await store.advance({ key, generation: 2, confirmed: { occurredAt: 200, eventId: 'b' }, at: 1 });
    const failures = await store.recordFailure({ key, generation: 2, at: 1 });
    await store.finish({ key, generation: 2, at: 1 });
    const rewound = await store.rewind({ key, generation: 2, at: 1 });

    expect([advanced, failures, rewound]).toEqual([false, undefined, false]);
    expect(seed.cursor('alpha', 'on-post')).toEqual(before);
  });

  it('確定位置の更新は、新しい位置が確定位置より後のときだけ効き、同じ位置と前の位置では何も書き換えず、失敗を知らせる', async () => {
    const { seed, store } = setup();
    seed.putCursor('alpha', 'on-post', {
      sent: [200, 'b'],
      confirmed: [200, 'b'],
      generation: 3,
      inFlightSince: 50,
      failures: 2,
    });
    const advance = (occurredAt: number, eventId: string) =>
      store.advance({ key, generation: 3, confirmed: { occurredAt, eventId }, at: 9 });
    const before = seed.cursor('alpha', 'on-post');

    const same = await advance(200, 'b');
    const earlierEventId = await advance(200, 'a');
    const earlierTime = await advance(100, 'z');
    const unchanged = seed.cursor('alpha', 'on-post');
    const laterEventId = await advance(200, 'c');
    const laterTime = await advance(300, 'a');

    expect([same, earlierEventId, earlierTime]).toEqual([false, false, false]);
    expect(unchanged).toEqual(before);
    expect([laterEventId, laterTime]).toEqual([true, true]);
    expect(seed.cursor('alpha', 'on-post')).toMatchObject({
      confirmed_occurred_at: 300,
      confirmed_event_id: 'a',
      consecutive_failures: 0,
    });
  });

  it('アーカイブのための読み飛ばしは、確定位置が新しい位置より前のときだけ効き、失敗を1行記録する', async () => {
    const { seed, store } = setup();
    seed.putCursor('alpha', 'on-post', { sent: [200, 'b'], confirmed: [100, 'a'], generation: 3, inFlightSince: 50 });
    const cursor = await store.resolve(key);
    const skip = (id: string, at: number) =>
      store.skipForArchive(
        PluginFailure.skippedByArchive({
          cursor: cursor!,
          position: PluginEventCursor.cutoffPositionOf(at),
          id,
          at: 9,
        }),
      );

    const earlier = await skip('f1', 100);
    const ahead = await skip('f2', 101);
    const same = await skip('f3', 101);

    expect([earlier, ahead, same]).toEqual([false, true, false]);
    expect(seed.cursor('alpha', 'on-post')).toMatchObject({
      sent_occurred_at: 101,
      sent_event_id: '',
      confirmed_occurred_at: 101,
      confirmed_event_id: '',
      generation: 4,
      in_flight_since: null,
    });
    expect(seed.failureIds()).toEqual(['f2']);
  });

  it('アーカイブのための読み飛ばしが記録する始まりは、カーソルを読んだ後に進んだ確定位置ではなく、更新の直前の確定位置になる', async () => {
    const { seed, sqlite, store } = setup();
    seed.putCursor('alpha', 'on-post', { sent: [100, 'a'], confirmed: [100, 'a'], generation: 3 });
    const cursor = await store.resolve(key);
    await store.advance({ key, generation: 3, confirmed: { occurredAt: 150, eventId: 'c' }, at: 1 });

    const skipped = await store.skipForArchive(
      PluginFailure.skippedByArchive({
        cursor: cursor!,
        position: PluginEventCursor.cutoffPositionOf(200),
        id: 'f1',
        at: 9,
      }),
    );

    expect(skipped).toBe(true);
    expect(sqlite.prepare('SELECT * FROM plugin_failures').all()).toEqual([{
      id: 'f1',
      plugin_id: 'alpha',
      handler_name: 'on-post',
      reason: 'skippedByArchive',
      skipped_from_occurred_at: 150,
      skipped_from_event_id: 'c',
      skipped_to_occurred_at: 200,
      skipped_to_event_id: '',
      recorded_at: 9,
    }]);
  });

  it('連続失敗の読み飛ばしは、世代番号と確定位置が一致するときだけ、失敗を1行記録して確定位置を進め、連続失敗回数を 0 に戻す', async () => {
    const { seed, store } = setup();
    seed.putCursor('alpha', 'on-post', {
      sent: [200, 'b'],
      confirmed: [100, 'a'],
      generation: 3,
      inFlightSince: 50,
      failures: 5,
    });
    const skip = (id: string, generation: number, skippedFrom: { occurredAt: number; eventId: string }) =>
      store.skipAfterConsecutiveFailures(
        Result.unsafeUnwrap(PluginFailure.skippedAfterConsecutiveFailures({
          key,
          generation,
          skippedFrom,
          skippedTo: { occurredAt: 200, eventId: 'b' },
          id,
          at: 9,
        })),
      );

    const staleGeneration = await skip('f1', 2, { occurredAt: 100, eventId: 'a' });
    const movedPosition = await skip('f2', 3, { occurredAt: 100, eventId: 'z' });
    const before = seed.cursor('alpha', 'on-post');
    const skipped = await skip('f3', 3, { occurredAt: 100, eventId: 'a' });

    expect([staleGeneration, movedPosition, skipped]).toEqual([false, false, true]);
    expect(before).toMatchObject({ confirmed_event_id: 'a', consecutive_failures: 5 });
    expect(seed.cursor('alpha', 'on-post')).toMatchObject({
      sent_event_id: 'b',
      confirmed_occurred_at: 200,
      confirmed_event_id: 'b',
      generation: 3,
      in_flight_since: 50,
      consecutive_failures: 0,
    });
    expect(seed.failureIds()).toEqual(['f3']);
  });

  it('連続失敗の読み飛ばしが記録する失敗は、飛ばす前の位置と飛ばしたイベントの位置と理由を持つ', async () => {
    const { seed, sqlite, store } = setup();
    seed.putCursor('alpha', 'on-post', { sent: [100, 'a'], confirmed: [100, 'a'], generation: 3, failures: 5 });

    await store.skipAfterConsecutiveFailures(
      Result.unsafeUnwrap(PluginFailure.skippedAfterConsecutiveFailures({
        key,
        generation: 3,
        skippedFrom: { occurredAt: 100, eventId: 'a' },
        skippedTo: { occurredAt: 150, eventId: 'c' },
        id: 'f1',
        at: 9,
      })),
    );

    expect(sqlite.prepare('SELECT * FROM plugin_failures').all()).toEqual([{
      id: 'f1',
      plugin_id: 'alpha',
      handler_name: 'on-post',
      reason: 'skippedAfterConsecutiveFailures',
      skipped_from_occurred_at: 100,
      skipped_from_event_id: 'a',
      skipped_to_occurred_at: 150,
      skipped_to_event_id: 'c',
      recorded_at: 9,
    }]);
  });

  it('連続失敗の読み飛ばしは、飛ばした先の位置が飛ばす前の位置と同じか前のときは、確定位置を戻さず、失敗も記録しない', async () => {
    const { seed, store } = setup();
    seed.putCursor('alpha', 'on-post', { sent: [200, 'b'], confirmed: [200, 'b'], generation: 3, failures: 5 });
    const before = seed.cursor('alpha', 'on-post');
    const valid = Result.unsafeUnwrap(PluginFailure.skippedAfterConsecutiveFailures({
      key,
      generation: 3,
      skippedFrom: { occurredAt: 200, eventId: 'b' },
      skippedTo: { occurredAt: 300, eventId: 'c' },
      id: 'f1',
      at: 9,
    }));

    const same = await store.skipAfterConsecutiveFailures({ ...valid, skippedTo: valid.skippedFrom });
    const earlier = await store.skipAfterConsecutiveFailures({
      ...valid,
      skippedTo: { occurredAt: 100, eventId: 'a' },
    });

    expect([same, earlier]).toEqual([false, false]);
    expect(seed.cursor('alpha', 'on-post')).toEqual(before);
    expect(seed.failureIds()).toEqual([]);
  });

  it('処理中のカーソルには送信を記録せず、先に記録した配送処理だけが世代番号を得る', async () => {
    const { seed, store } = setup();
    seed.putCursor('alpha', 'on-post', { sent: [100, 'a'], confirmed: [100, 'a'], generation: 3 });
    const sent = { occurredAt: 200, eventId: 'b' };

    const first = await store.markSent({ key, generation: 3, sent, at: 10 });
    const second = await store.markSent({ key, generation: 3, sent, at: 11 });

    expect([first, second]).toEqual([4, undefined]);
    expect(seed.cursor('alpha', 'on-post')).toMatchObject({ generation: 4, in_flight_since: 10 });
  });

  it('同じ occurredAt のイベントは eventId の順に読み、位置より後のものだけを返す', async () => {
    const { seed, source } = setup();
    for (const eventId of ['c', 'a', 'b']) seed.addEvent({ eventId, occurredAt: 100 });
    seed.addEvent({ eventId: 'z', occurredAt: 99 });

    const records = await source.readAfter({
      after: { occurredAt: 100, eventId: 'a' },
      occurredBefore: 1000,
      eventNames: ['post.created'],
      limit: 10,
    });
    const latest = await source.latestPosition();

    expect(records.map(({ eventId }) => eventId)).toEqual(['b', 'c']);
    expect(latest).toEqual({ occurredAt: 100, eventId: 'c' });
  });
});
