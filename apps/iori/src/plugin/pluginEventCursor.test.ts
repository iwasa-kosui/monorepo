import { afterEach, describe, expect, it } from 'vitest';

import { createPluginEventSeed } from '../adaptor/d1/__tests__/pluginEventSeed.ts';
import { createSqliteD1Fixture } from '../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1PluginEventCursorStore } from '../adaptor/d1/pluginEventCursor/pluginEventCursorStore.ts';
import { PluginEventCursor, PluginFailure } from './pluginEventCursor.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const cursorConfirmedAt = async (occurredAt: number, eventId: string) => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  createPluginEventSeed(fixture).putCursor('alpha', 'on-post', {
    sent: [occurredAt, eventId],
    confirmed: [occurredAt, eventId],
  });
  const cursor = await createD1PluginEventCursorStore(fixture.db).resolve({
    pluginId: 'alpha',
    handlerName: 'on-post',
  });
  return cursor!;
};

describe('PluginEventCursor', () => {
  const position = PluginEventCursor.cutoffPositionOf(1000);

  it('確定した位置が締め切りの位置より前のカーソルだけを遅れているとみなす', async () => {
    const earlierTime = await cursorConfirmedAt(999, 'zzz');
    const atCutoffWithEventId = await cursorConfirmedAt(1000, 'a');
    const atCutoffPosition = await cursorConfirmedAt(1000, '');
    const later = await cursorConfirmedAt(1001, '');

    expect(
      [earlierTime, atCutoffWithEventId, atCutoffPosition, later].map((cursor) =>
        PluginEventCursor.isBehind(cursor, position)
      ),
    ).toEqual([true, false, false, false]);
  });
});

describe('PluginFailure', () => {
  it('読み飛ばしの失敗は、遅れたカーソルの識別子と締め切りの位置を、引数の id と時刻で記録する', async () => {
    const cursor = await cursorConfirmedAt(500, 'e1');

    const failure = PluginFailure.skippedByArchive({
      cursor,
      position: PluginEventCursor.cutoffPositionOf(1000),
      id: 'f1',
      at: 2000,
    });

    expect(failure).toEqual({
      pluginId: 'alpha',
      handlerName: 'on-post',
      id: 'f1',
      reason: 'skippedByArchive',
      skippedTo: { occurredAt: 1000, eventId: '' },
      recordedAt: 2000,
    });
  });

  it('連続失敗の読み飛ばしの失敗は、鍵と世代番号と飛ばす前後の位置を、引数の id と時刻で記録する', () => {
    const failure = PluginFailure.skippedAfterConsecutiveFailures({
      key: { pluginId: 'alpha', handlerName: 'on-post' },
      generation: 3,
      skippedFrom: { occurredAt: 500, eventId: 'e1' },
      skippedTo: { occurredAt: 600, eventId: 'e2' },
      id: 'f1',
      at: 2000,
    });

    expect(failure).toEqual({
      pluginId: 'alpha',
      handlerName: 'on-post',
      id: 'f1',
      reason: 'skippedAfterConsecutiveFailures',
      generation: 3,
      skippedFrom: { occurredAt: 500, eventId: 'e1' },
      skippedTo: { occurredAt: 600, eventId: 'e2' },
      recordedAt: 2000,
    });
  });
});
