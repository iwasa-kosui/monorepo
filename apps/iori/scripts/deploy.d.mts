import type { WorkerConfig } from './worker-config-file.mjs';

export type DeployEnvironment = {
  apiToken: string;
  accountId: string;
  workerName: string;
  origin: string;
  d1DatabaseName: string;
  d1DatabaseId: string | undefined;
  kvNamespaceId: string | undefined;
  kvNamespaceTitle: string | undefined;
  r2BucketName: string;
  r2EventArchiveBucketName: string;
  queueName: string;
  queueConsumer: boolean;
  deadLetterQueueName: string | undefined;
  requireExistingWorker: boolean;
  vapidSubject: string;
  defaultTimeZone: string;
};

export type IdLookup = { ok: true; id: string } | { ok: false; error: string };

export type WranglerResult = { status: number; stdout: string };

export const parseDeployEnvironment: (
  env: Record<string, string | undefined>,
) => { ok: true; value: DeployEnvironment } | { ok: false; errors: string[] };

export const findD1DatabaseId: (listing: string, name: string) => IdLookup;

export const findKvNamespaceId: (listing: string, title: string) => IdLookup;

export const renderDeployConfig: (input: {
  template: string;
  environment: DeployEnvironment;
  ids: { d1DatabaseId: string; kvNamespaceId: string };
  baseDirectory: string;
  d1Migrations?: { dir: string; table: string };
}) => WorkerConfig;

export const runWrangler: (args: readonly string[], options?: { capture?: boolean }) => WranglerResult;

export const deploy: (input?: {
  env?: Record<string, string | undefined>;
  run?: (args: readonly string[], options?: { capture?: boolean }) => WranglerResult;
  fetchImpl?: (url: string, init: { headers: { Authorization: string } }) => Promise<{
    status: number;
    json: () => Promise<unknown>;
  }>;
  loadPlugins?: () => Promise<readonly { readonly id: string; readonly migrations?: string }[]>;
  pluginMigrationsDirectory?: string;
  outputDirectory?: string;
  template?: string;
  baseDirectory?: string;
}) => Promise<void>;
