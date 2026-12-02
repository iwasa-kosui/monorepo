import { resolveBlueskyTimelineConfig } from '../runtime/blueskyTimeline.ts';
import type { IoriWorkerEnv } from '../workerEnv.ts';
import { type BlueskyAccountsLister, type BlueskyAccountSync, listActiveBlueskyAccounts } from './blueskyAccounts.ts';
import { collectBlueskyChatPushForAccount } from './blueskyChatPushTasks.ts';
import { collectBlueskyNotificationsForAccount } from './blueskyNotificationTasks.ts';
import { BlueskySyncMessage } from './blueskySyncMessage.ts';
import { collectBlueskyTimelineForAccount } from './blueskyTimelineTasks.ts';
import type { ScheduledTask } from './scheduledTasks.ts';

const QUEUE_BATCH_MAX_MESSAGES = 100;
const STALE_AFTER_MS = 5 * 60 * 1000;

export const createEnqueueBlueskySyncTask = (
  listAccounts: BlueskyAccountsLister = listActiveBlueskyAccounts,
): ScheduledTask => ({
  name: 'enqueueBlueskySync',
  run: async ({ env, scheduledTime }) => {
    if (resolveBlueskyTimelineConfig(env) === undefined) return;
    const accounts = await listAccounts(env);
    const messages = BlueskySyncMessage.split(accounts.map((account) => account.userId), scheduledTime.getTime());
    for (let index = 0; index < messages.length; index += QUEUE_BATCH_MAX_MESSAGES) {
      await env.FEDIFY_QUEUE.sendBatch(
        messages.slice(index, index + QUEUE_BATCH_MAX_MESSAGES).map((body) => ({ body, contentType: 'json' as const })),
      );
    }
    if (messages.length > 0) {
      console.info('iori bluesky sync enqueued.', { messages: messages.length, users: accounts.length });
    }
  },
});

export const enqueueBlueskySyncTask = createEnqueueBlueskySyncTask();

export type BlueskySyncStep = Readonly<{ label: string; run: BlueskyAccountSync }>;

export type BlueskySyncQueueMessage = Readonly<{ body: unknown; ack: () => void }>;

export type BlueskySyncDeps = Readonly<{
  listAccounts: BlueskyAccountsLister;
  steps: readonly BlueskySyncStep[];
  now: () => number;
}>;

const defaultDeps: BlueskySyncDeps = {
  listAccounts: listActiveBlueskyAccounts,
  steps: [
    { label: 'bluesky timeline', run: collectBlueskyTimelineForAccount },
    { label: 'bluesky notifications', run: collectBlueskyNotificationsForAccount },
    { label: 'bluesky chat push', run: collectBlueskyChatPushForAccount },
  ],
  now: Date.now,
};

const syncMessage = async (
  env: IoriWorkerEnv,
  body: unknown,
  deps: BlueskySyncDeps,
): Promise<void> => {
  const parsed = BlueskySyncMessage.parse(body);
  if (!parsed.ok) {
    console.error('iori bluesky sync: malformed message dropped.', { error: parsed.err.message });
    return;
  }
  const { userIds, scheduledTime } = parsed.val;
  if (deps.now() - scheduledTime > STALE_AFTER_MS) {
    console.info('iori bluesky sync: stale message dropped.', { scheduledTime, users: userIds.length });
    return;
  }
  if (resolveBlueskyTimelineConfig(env) === undefined) return;
  const active = new Map((await deps.listAccounts(env)).map((account) => [account.userId, account]));
  for (const userId of userIds) {
    const account = active.get(userId);
    if (account === undefined) continue;
    for (const step of deps.steps) {
      try {
        await step.run(env, account);
      } catch (error) {
        console.error(`iori ${step.label}: failed for a user.`, { userId, error });
      }
    }
  }
};

export const processBlueskySyncMessages = async (
  env: IoriWorkerEnv,
  messages: readonly BlueskySyncQueueMessage[],
  deps: BlueskySyncDeps = defaultDeps,
): Promise<void> => {
  for (const message of messages) {
    try {
      await syncMessage(env, message.body, deps);
    } catch (error) {
      console.error('iori bluesky sync: failed.', { error });
    } finally {
      message.ack();
    }
  }
};
