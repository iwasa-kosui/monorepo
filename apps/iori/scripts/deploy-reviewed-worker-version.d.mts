import type { TargetIdentity } from './fresh-target.mjs';
import type { InfrastructureCommand } from './infrastructure-command.mjs';
export function deployReviewedWorkerVersion(
  input: {
    identity: TargetIdentity;
    resources: { d1Id: string; kvId: string };
    admissionEnvironment: Record<string, string>;
    mode: 'sealed' | 'smoke' | 'active';
    signal: AbortSignal;
    runCommand?: InfrastructureCommand;
    migrateD1?: boolean;
    loadPlugins?: () => Promise<readonly { readonly id: string; readonly migrations?: string }[]>;
    pluginMigrationsDirectory?: string;
    onStage?: (stage: string) => void;
  },
): Promise<string>;
export function parseInitialMigrationTables(sql: string): string[];
export function decideD1Baseline(
  input: { initialTables: string[]; presentTables: string[]; migrationRows: number | undefined },
): 'apply' | 'baseline' | 'mismatch';
