export const xDataStatements: readonly string[];
export const xDataTargets: readonly string[];
export type XDataRow = { target: string; n: number };
export function buildRow(results: unknown, target: string): XDataRow;
export function durationOf(results: unknown): number | null;
export function noticeLines(rows: XDataRow[], durationMs?: number | null): string[];
export function statementGapMs(durationMs: number | null): number;
export function xDataStats(options: {
  env: Record<string, string | undefined>;
  signal?: AbortSignal;
  fetchRequest?: typeof fetch;
  notice?: (line: string) => void;
  output?: (text: string) => void;
  now?: number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<void>;
export function xDataStatsFailureLines(error: unknown): string[];
