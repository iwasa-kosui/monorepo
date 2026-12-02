import type { ExecutionContext } from '@cloudflare/workers-types';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PluginEventMessage } from './plugin/pluginEventMessage.ts';
import { admissionFixture } from './testing/admissionFixture.ts';
import worker from './worker.ts';
import type { IoriWorkerEnv } from './workerEnv.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Queue の振り分け', () => {
  it('iori-plugin-event のメッセージを、Fedify に渡さずプラグインの events の処理に渡し、ack する', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const env = { ...admissionFixture(), DB: {}, FEDIFY_KV: {}, FEDIFY_QUEUE: {} } as unknown as IoriWorkerEnv;
    const ack = vi.fn();
    const retry = vi.fn();

    await worker.queue(
      {
        queue: 'iori-production-fixture1-fedify',
        messages: [{
          body: PluginEventMessage.create({
            pluginId: 'missing',
            handlerName: 'on-post',
            generation: 1,
            eventIds: ['e1'],
          }),
          ack,
          retry,
        }],
      } as never,
      env,
      {} as ExecutionContext,
    );

    expect(warn).toHaveBeenCalledWith(
      'iori plugin events: message for an unregistered handler dropped.',
      { pluginId: 'missing', handlerName: 'on-post' },
    );
    expect(ack).toHaveBeenCalledOnce();
    expect(retry).not.toHaveBeenCalled();
  });
});
