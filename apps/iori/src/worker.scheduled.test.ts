import type { ScheduledController } from '@cloudflare/workers-types';
import { beforeEach, expect, it, vi } from 'vitest';

import worker from './worker.ts';

const { task } = vi.hoisted(() => ({
  task: vi.fn(async (_context: import('./scheduled/scheduledTasks.ts').ScheduledTaskContext) => undefined),
}));

vi.mock('./runtime/workerRuntime.ts', () => ({ createWorkerRuntimePorts: vi.fn() }));
vi.mock('./federation.cloudflare.ts', () => ({ processCloudflareFedifyQueueBatch: vi.fn() }));
vi.mock('./scheduled/scheduledTasks.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./scheduled/scheduledTasks.ts')>()),
  scheduledTasks: { '0 * * * *': [{ name: 'test-task', run: task }] },
}));

const controller = { cron: '0 * * * *', scheduledTime: Date.UTC(2026, 0, 1) } as ScheduledController;

beforeEach(() => vi.clearAllMocks());

it('runs the tasks registered for the cron', async () => {
  await worker.scheduled(controller, {} as never, { waitUntil: vi.fn() } as never);
  expect(task).toHaveBeenCalledOnce();
});
