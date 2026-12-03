export const MIGRATIONS_TABLE: string;
export function parseInitialMigrationTables(sql: string): string[];
export function readInitialMigration(): Promise<{ name: string; tables: string[] } | undefined>;
export function presentTablesSql(tables: readonly string[]): string;
export const migrationCountSql: string;
export function baselineSql(name: string): string;
export function parseD1Rows(stdout: string): { name: string; count: number }[] | undefined;
export function decideD1Baseline(
  input: { initialTables: string[]; presentTables: string[]; migrationRows: number | undefined },
): 'apply' | 'baseline' | 'mismatch';
