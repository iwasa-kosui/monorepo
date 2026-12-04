import { pluginInboxActivityTypes } from '@iwasa-kosui/iori-plugin-api';
import { z } from 'zod/v4';

import { ActorId } from '../domain/actor/actorId.ts';
import { Schema } from '../helper/schema.ts';

export const PLUGIN_INBOX_MESSAGE_TYPE = 'iori-plugin-inbox';

const zodType = z.object({
  type: z.literal(PLUGIN_INBOX_MESSAGE_TYPE),
  pluginId: z.string().min(1),
  handlerName: z.string().min(1),
  actorId: z.optional(ActorId.zodType),
  activityType: z.enum(pluginInboxActivityTypes),
  activity: z.record(z.string(), z.unknown()),
  receivedAt: z.number().int().nonnegative(),
});

export type PluginInboxMessage = z.output<typeof zodType>;

const schema = Schema.create<PluginInboxMessage, z.input<typeof zodType>>(zodType);

export const PluginInboxMessage = {
  ...schema,
  isType: (body: unknown): boolean =>
    body !== null && typeof body === 'object' && Reflect.get(body, 'type') === PLUGIN_INBOX_MESSAGE_TYPE,
  create: (
    input: Readonly<{
      pluginId: string;
      handlerName: string;
      actorId?: ActorId;
      activityType: PluginInboxMessage['activityType'];
      activity: PluginInboxMessage['activity'];
      receivedAt: number;
    }>,
  ): PluginInboxMessage => ({
    type: PLUGIN_INBOX_MESSAGE_TYPE,
    pluginId: input.pluginId,
    handlerName: input.handlerName,
    ...(input.actorId === undefined ? {} : { actorId: input.actorId }),
    activityType: input.activityType,
    activity: input.activity,
    receivedAt: input.receivedAt,
  }),
} as const;
