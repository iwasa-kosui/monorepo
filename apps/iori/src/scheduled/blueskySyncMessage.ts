import { z } from 'zod/v4';

import { UserId } from '../domain/user/userId.ts';
import { Schema } from '../helper/schema.ts';

export const BLUESKY_SYNC_MESSAGE_TYPE = 'iori-bluesky-sync';
export const BLUESKY_SYNC_USERS_PER_MESSAGE = 10;

const zodType = z.object({
  type: z.literal(BLUESKY_SYNC_MESSAGE_TYPE),
  userIds: z.array(UserId.zodType).min(1).max(BLUESKY_SYNC_USERS_PER_MESSAGE),
  scheduledTime: z.number().int().nonnegative(),
});

export type BlueskySyncMessage = z.output<typeof zodType>;

const schema = Schema.create<BlueskySyncMessage, z.input<typeof zodType>>(zodType);

export const BlueskySyncMessage = {
  ...schema,
  isType: (body: unknown): boolean =>
    body !== null && typeof body === 'object' && Reflect.get(body, 'type') === BLUESKY_SYNC_MESSAGE_TYPE,
  split: (userIds: readonly UserId[], scheduledTime: number): readonly BlueskySyncMessage[] => {
    const messages: BlueskySyncMessage[] = [];
    for (let index = 0; index < userIds.length; index += BLUESKY_SYNC_USERS_PER_MESSAGE) {
      messages.push({
        type: BLUESKY_SYNC_MESSAGE_TYPE,
        userIds: userIds.slice(index, index + BLUESKY_SYNC_USERS_PER_MESSAGE),
        scheduledTime,
      });
    }
    return messages;
  },
} as const;
