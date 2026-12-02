import { RA } from '@iwasa-kosui/result';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserId } from '../domain/user/userId.ts';
import type { BlueskyAccountConfig } from '../runtime/blueskyCredential.ts';
import type { CollectBlueskyNotificationsUseCase } from '../useCase/collectBlueskyNotifications.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { createCollectBlueskyNotificationsForAccount } from './blueskyNotificationTasks.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const recorderStub = () => ({
  succeededStore: { save: vi.fn(async () => RA.ok(undefined)) },
  failedStore: { save: vi.fn(async () => RA.ok(undefined)) },
});

const NOW = Date.UTC(2026, 10, 12, 3, 4, 5);
const SUMMARY = { pages: 1, fetched: 10, saved: 3, dropped: 1, pushed: 2 };
const VALID_KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const ALICE = UserId.orThrow('00000000-0000-4000-8000-000000000001');
const BOB = UserId.orThrow('00000000-0000-4000-8000-000000000002');
const accountOf = (userId: UserId): BlueskyAccountConfig => ({
  userId,
  credentialKey: VALID_KEY,
});

describe('collectBlueskyNotificationsForAccount', () => {
  describe('ユーザーごとの取り込み', () => {
    const setup = (behaviors: Record<string, () => ReturnType<CollectBlueskyNotificationsUseCase['run']>>) => {
      const recorders = new Map<string, ReturnType<typeof recorderStub>>();
      const runs: string[] = [];
      const sync = createCollectBlueskyNotificationsForAccount(
        (_env, account) =>
          ({
            run: () => {
              runs.push(account.userId);
              return behaviors[account.userId]!();
            },
          }) as unknown as CollectBlueskyNotificationsUseCase,
        (_env, userId) => {
          const recorder = recorderStub();
          recorders.set(userId, recorder);
          return recorder;
        },
      );
      const run = async () => {
        for (const userId of [ALICE, BOB]) await sync({} as IoriWorkerEnv, accountOf(userId));
      };
      return { run, recorders, runs };
    };

    it('ユーザーごとに取り込み、それぞれのユーザーの同期状態に成功を記録する', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => undefined);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
      const t = setup({ [ALICE]: async () => RA.ok(SUMMARY), [BOB]: async () => RA.ok(SUMMARY) });

      await t.run();

      expect(t.runs).toEqual([ALICE, BOB]);
      for (const userId of [ALICE, BOB]) {
        expect(t.recorders.get(userId)!.succeededStore.save).toHaveBeenCalledWith('notifications', NOW);
        expect(t.recorders.get(userId)!.failedStore.save).not.toHaveBeenCalled();
      }
    });

    it('取り込みが Err なら、秘密を含まない短い文字列を console.error に出し、そのユーザーにだけ失敗を記録する', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => undefined);
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
      const t = setup({
        [ALICE]: async () =>
          RA.err({
            type: 'BlueskyClientError' as const,
            kind: 'auth' as const,
            message: 'app.bsky.notification.listNotifications failed: status 401 ExpiredToken',
            status: 401,
            code: 'ExpiredToken',
          }),
        [BOB]: async () => RA.ok(SUMMARY),
      });

      await t.run();

      expect(error).toHaveBeenCalledOnce();
      expect(error).toHaveBeenCalledWith(
        'iori bluesky notifications: collection failed. app.bsky.notification.listNotifications failed: status 401 ExpiredToken',
        { userId: ALICE },
      );
      expect(t.recorders.get(ALICE)!.failedStore.save).toHaveBeenCalledWith(
        'notifications',
        NOW,
        'auth',
        'ExpiredToken',
      );
      expect(t.recorders.get(ALICE)!.succeededStore.save).not.toHaveBeenCalled();
      expect(t.recorders.get(BOB)!.succeededStore.save).toHaveBeenCalledWith('notifications', NOW);
      expect(t.recorders.get(BOB)!.failedStore.save).not.toHaveBeenCalled();
    });
  });
});
