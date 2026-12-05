import { afterEach, describe, expect, it, vi } from 'vitest';

import { syncInterestFeedSourcesTask } from './interestTasks.ts';
import type { ScheduledTaskContext } from './scheduledTasks.ts';

const contextWith = (value: string | undefined): ScheduledTaskContext => ({
  env: { IORI_INTEREST_FEED_URL: value } as never,
  scheduledTime: new Date('2026-01-01T21:00:00Z'),
  waitUntil: () => undefined,
});

afterEach(() => vi.restoreAllMocks());

describe('syncInterestFeedSourcesTask', () => {
  it.each([undefined, '', '  '])(
    'フィードの URL が %j のときは、データベースにも外部にも触らず、無効であることをログに出す',
    async (value) => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      await expect(syncInterestFeedSourcesTask.run(contextWith(value))).resolves.toBeUndefined();

      expect(info).toHaveBeenCalledWith('iori interest feed sync is disabled.');
      expect(warn).not.toHaveBeenCalled();
    },
  );
});
