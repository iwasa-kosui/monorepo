import { z } from 'zod/v4';

import { ActorId } from '../domain/actor/actorId.ts';
import { Schema } from '../helper/schema.ts';

export const PLUGIN_SCHEDULED_MESSAGE_TYPE = 'iori-plugin-scheduled';

const zodType = z.object({
  type: z.literal(PLUGIN_SCHEDULED_MESSAGE_TYPE),
  pluginId: z.string().min(1),
  taskName: z.string().min(1),
  actorId: z.optional(ActorId.zodType),
  scheduledTime: z.number().int().nonnegative(),
});

export type PluginScheduledMessage = z.output<typeof zodType>;

const schema = Schema.create<PluginScheduledMessage, z.input<typeof zodType>>(zodType);

export const PluginScheduledMessage = {
  ...schema,
  isType: (body: unknown): boolean =>
    body !== null && typeof body === 'object' && Reflect.get(body, 'type') === PLUGIN_SCHEDULED_MESSAGE_TYPE,
  create: (
    input: Readonly<{ pluginId: string; taskName: string; actorId?: ActorId; scheduledTime: number }>,
  ): PluginScheduledMessage => ({
    type: PLUGIN_SCHEDULED_MESSAGE_TYPE,
    pluginId: input.pluginId,
    taskName: input.taskName,
    ...(input.actorId === undefined ? {} : { actorId: input.actorId }),
    scheduledTime: input.scheduledTime,
  }),
} as const;
