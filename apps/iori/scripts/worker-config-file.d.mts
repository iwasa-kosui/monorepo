export const stripJsonc: (source: string) => string;

export type WorkerConfig = {
  main: string;
  alias?: Record<string, string>;
  assets?: { directory: string; [key: string]: unknown };
  vars: Record<string, string>;
  d1_databases: { database_id: string; migrations_dir: string; migrations_table?: string; [key: string]: unknown }[];
  kv_namespaces: { binding: string; id: string }[];
  queues: {
    producers?: unknown[];
    consumers?: { queue: string; dead_letter_queue?: string; [key: string]: unknown }[];
  };
  routes?: unknown;
  [key: string]: unknown;
};

export const resolveWorkerConfigPaths: (
  config: WorkerConfig,
  options?: { baseDirectory?: string; d1Migrations?: { dir: string; table: string } },
) => WorkerConfig;

export const createLocalWorkerConfig: (options?: {
  d1Migrations?: { dir: string; table: string };
}) => Promise<{ path: string; cleanup: () => Promise<void> }>;
