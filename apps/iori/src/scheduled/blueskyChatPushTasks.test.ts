import { RA } from '@iwasa-kosui/result';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserId } from '../domain/user/userId.ts';
import type { BlueskyAccountConfig } from '../runtime/blueskyCredential.ts';
import type { CollectBlueskyChatPushUseCase } from '../useCase/collectBlueskyChatPush.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { createCollectBlueskyChatPushForAccount } from './blueskyChatPushTasks.ts';

afterEach(() => vi.restoreAllMocks());

const ALICE = UserId.orThrow('00000000-0000-4000-8000-000000000001');
const BOB = UserId.orThrow('00000000-0000-4000-8000-000000000002');
const accountOf = (userId: UserId): BlueskyAccountConfig => ({ userId, credentialKey: undefined });
const SUMMARY = { skipped: null, fetched: 1, notified: 1, pushed: 1 };
const ENV = {} as IoriWorkerEnv;

describe('collectBlueskyChatPushForAccount', () => {
  it('渡されたユーザーのアカウントで動かし、結果をログに出す', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const runs: string[] = [];
    const sync = createCollectBlueskyChatPushForAccount(
      (_env, account) =>
        ({
          run: async () => {
            runs.push(account.userId);
            return RA.ok(SUMMARY);
          },
        }) as unknown as CollectBlueskyChatPushUseCase,
    );

    await sync(ENV, accountOf(ALICE));
    await sync(ENV, accountOf(BOB));

    expect(runs).toEqual([ALICE, BOB]);
    expect(info).toHaveBeenCalledWith('iori bluesky chat push collected.', { userId: ALICE, ...SUMMARY });
    expect(info).toHaveBeenCalledWith('iori bluesky chat push collected.', { userId: BOB, ...SUMMARY });
  });

  it('ユースケースが作れないときは何もしない', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);

    await createCollectBlueskyChatPushForAccount(() => undefined)(ENV, accountOf(ALICE));

    expect(info).not.toHaveBeenCalled();
  });

  it('Err なら、秘密を含まない短い文字列を console.error に出す', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const sync = createCollectBlueskyChatPushForAccount(
      () =>
        ({
          run: async () =>
            RA.err({ type: 'BlueskyClientError' as const, kind: 'auth' as const, message: 'getChat failed: 401' }),
        }) as unknown as CollectBlueskyChatPushUseCase,
    );

    await sync(ENV, accountOf(ALICE));

    expect(error).toHaveBeenCalledWith('iori bluesky chat push: collection failed. getChat failed: 401', {
      userId: ALICE,
    });
  });
});
