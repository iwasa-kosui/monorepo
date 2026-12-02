import type { ExecutionContext } from '@cloudflare/workers-types';
import { expect, it, vi } from 'vitest';

import { processCloudflareFedifyQueueBatch } from './federation.cloudflare.ts';
import worker from './worker.ts';
vi.mock('./runtime/workerRuntime.ts', () => ({ createWorkerRuntimePorts: vi.fn() }));
vi.mock('./federation.cloudflare.ts', () => ({ processCloudflareFedifyQueueBatch: vi.fn() }));
it('does not pass Bluesky sync messages to Fedify, and acknowledges them without retry', async () => {
  vi.clearAllMocks();
  const env = {};
  const sync = {
    body: { type: 'iori-bluesky-sync', userIds: ['00000000-0000-4000-8000-000000000001'], scheduledTime: Date.now() },
    ack: vi.fn(),
    retry: vi.fn(),
  };
  const fedify = { body: { type: 'inbox', id: 'a' }, ack: vi.fn(), retry: vi.fn() };
  await worker.queue(
    { queue: 'iori-production-fixture1-fedify', messages: [sync, fedify, sync] } as never,
    env as never,
    {} as ExecutionContext,
  );
  expect(processCloudflareFedifyQueueBatch).toHaveBeenCalledOnce();
  const passed = vi.mocked(processCloudflareFedifyQueueBatch).mock.calls[0]![0].messages;
  expect(passed).toEqual([fedify]);
  expect(sync.ack).toHaveBeenCalledTimes(2);
  expect(sync.retry).not.toHaveBeenCalled();
  expect(fedify.ack).not.toHaveBeenCalled();
});
it('does not pass plugin scheduled messages to Fedify, and acknowledges them without retry', async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const env = {};
  const plugin = {
    body: { type: 'iori-plugin-scheduled', pluginId: 'unregistered', taskName: 'sync', scheduledTime: Date.now() },
    ack: vi.fn(),
    retry: vi.fn(),
  };
  const fedify = { body: { type: 'inbox', id: 'a' }, ack: vi.fn(), retry: vi.fn() };
  await worker.queue(
    { queue: 'iori-production-fixture1-fedify', messages: [plugin, fedify, plugin] } as never,
    env as never,
    {} as ExecutionContext,
  );
  expect(processCloudflareFedifyQueueBatch).toHaveBeenCalledOnce();
  const passed = vi.mocked(processCloudflareFedifyQueueBatch).mock.calls[0]![0].messages;
  expect(passed).toEqual([fedify]);
  expect(plugin.ack).toHaveBeenCalledTimes(2);
  expect(plugin.retry).not.toHaveBeenCalled();
  expect(fedify.ack).not.toHaveBeenCalled();
});
it('acknowledges plugin scheduled messages even when Fedify fails, without calling Fedify for a plugin-only batch', async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const failure = new Error('fedify boom');
  vi.mocked(processCloudflareFedifyQueueBatch).mockRejectedValueOnce(failure);
  const env = {};
  const plugin = { body: { type: 'iori-plugin-scheduled' }, ack: vi.fn(), retry: vi.fn() };
  const fedify = { body: { type: 'inbox', id: 'a' }, ack: vi.fn(), retry: vi.fn() };
  await expect(
    worker.queue(
      { queue: 'iori-production-fixture1-fedify', messages: [plugin, fedify] } as never,
      env as never,
      {} as ExecutionContext,
    ),
  ).rejects.toBe(failure);
  expect(plugin.ack).toHaveBeenCalledOnce();
  expect(plugin.retry).not.toHaveBeenCalled();
  vi.clearAllMocks();
  await worker.queue(
    { queue: 'iori-production-fixture1-fedify', messages: [plugin] } as never,
    env as never,
    {} as ExecutionContext,
  );
  expect(processCloudflareFedifyQueueBatch).not.toHaveBeenCalled();
  expect(plugin.ack).toHaveBeenCalledOnce();
});
it('does not call Fedify when a batch holds only Bluesky sync messages', async () => {
  vi.clearAllMocks();
  const env = {};
  const sync = { body: { type: 'iori-bluesky-sync', userIds: [], scheduledTime: 0 }, ack: vi.fn() };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await worker.queue(
    { queue: 'iori-production-fixture1-fedify', messages: [sync] } as never,
    env as never,
    {} as ExecutionContext,
  );
  expect(processCloudflareFedifyQueueBatch).not.toHaveBeenCalled();
  expect(sync.ack).toHaveBeenCalledOnce();
});
it('rejects when Fedify fails, after acknowledging Bluesky sync messages without retry', async () => {
  vi.clearAllMocks();
  const failure = new Error('fedify boom');
  vi.mocked(processCloudflareFedifyQueueBatch).mockRejectedValueOnce(failure);
  const env = {};
  const sync = {
    body: { type: 'iori-bluesky-sync', userIds: ['00000000-0000-4000-8000-000000000001'], scheduledTime: 0 },
    ack: vi.fn(),
    retry: vi.fn(),
  };
  const fedify = { body: { type: 'inbox', id: 'a' }, ack: vi.fn(), retry: vi.fn() };
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  await expect(
    worker.queue(
      { queue: 'iori-production-fixture1-fedify', messages: [sync, fedify] } as never,
      env as never,
      {} as ExecutionContext,
    ),
  ).rejects.toBe(failure);
  expect(processCloudflareFedifyQueueBatch).toHaveBeenCalledOnce();
  expect(sync.ack).toHaveBeenCalledOnce();
  expect(sync.retry).not.toHaveBeenCalled();
});
