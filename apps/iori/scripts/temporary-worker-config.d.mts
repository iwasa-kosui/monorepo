export const stripJsonc: (source: string) => string;

export const createDeploymentWorkerConfig: (options?: {
  withoutQueueProducer?: boolean;
  admissionMode?: string;
  admissionEnvironment?: Record<string, string>;
  d1Migrations?: { dir: string; table: string };
}) => Promise<{ path: string; cleanup: () => Promise<void> }>;

export const createLocalWorkerConfig: (options?: {
  d1Migrations?: { dir: string; table: string };
}) => Promise<{ path: string; cleanup: () => Promise<void> }>;
