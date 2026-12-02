import { createCollectBlueskyChatPushUseCase } from '../runtime/blueskyChatPush.ts';
import type { BlueskyAccountConfig } from '../runtime/blueskyCredential.ts';
import type { CollectBlueskyChatPushUseCase } from '../useCase/collectBlueskyChatPush.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import type { BlueskyAccountSync } from './blueskyAccounts.ts';

export const createCollectBlueskyChatPushForAccount = (
  createUseCase: (env: IoriWorkerEnv, account: BlueskyAccountConfig) => CollectBlueskyChatPushUseCase | undefined,
): BlueskyAccountSync =>
async (env, account) => {
  const useCase = createUseCase(env, account);
  if (useCase === undefined) return;
  const collected = await useCase.run();
  if (!collected.ok) {
    console.error(`iori bluesky chat push: collection failed. ${collected.err.message}`, {
      userId: account.userId,
    });
    return;
  }
  console.info('iori bluesky chat push collected.', { userId: account.userId, ...collected.val });
};

export const collectBlueskyChatPushForAccount = createCollectBlueskyChatPushForAccount((env, account) =>
  createCollectBlueskyChatPushUseCase(env, account, { holdLoginAfterFailure: true })
);
