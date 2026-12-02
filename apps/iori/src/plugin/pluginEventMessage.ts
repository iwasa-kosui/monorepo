import { z } from 'zod/v4';

import { Schema } from '../helper/schema.ts';

export const PLUGIN_EVENT_MESSAGE_TYPE = 'iori-plugin-event';

export const PLUGIN_EVENT_BATCH_SIZE = 100;

const zodType = z.object({
  type: z.literal(PLUGIN_EVENT_MESSAGE_TYPE),
  pluginId: z.string().min(1),
  handlerName: z.string().min(1),
  generation: z.number().int().nonnegative(),
  eventIds: z.array(z.string().min(1)).min(1).max(PLUGIN_EVENT_BATCH_SIZE),
});

export type PluginEventMessage = z.output<typeof zodType>;

const schema = Schema.create<PluginEventMessage, z.input<typeof zodType>>(zodType);

export const PluginEventMessage = {
  ...schema,
  isType: (body: unknown): boolean =>
    body !== null && typeof body === 'object' && Reflect.get(body, 'type') === PLUGIN_EVENT_MESSAGE_TYPE,
  create: (
    input: Readonly<{ pluginId: string; handlerName: string; generation: number; eventIds: readonly string[] }>,
  ): PluginEventMessage => ({
    type: PLUGIN_EVENT_MESSAGE_TYPE,
    pluginId: input.pluginId,
    handlerName: input.handlerName,
    generation: input.generation,
    eventIds: [...input.eventIds],
  }),
} as const;
