import type { QuickInfo, TypeProblem, TypeResult, TypeTestRun } from './typeService';

/** files は、型検査するすべてのファイルの、名前から内容への対応。 */
export type TypeRequest =
  & { id: number; files: Record<string, string> }
  & (
    | { type: 'value'; file: string; typeName: string }
    | { type: 'check'; testFile: string; valueOf: { file: string; typeName: string } }
    | { type: 'quick-info'; file: string; position: number }
  );

export type ValueResponse = { type: 'value'; result: TypeResult; problems: TypeProblem[]; version: string };
export type CheckResponse = {
  type: 'check';
  run: TypeTestRun;
  /** ファイルの名前から、そのファイルの問題への対応。 */
  problems: Record<string, TypeProblem[]>;
  value: TypeResult;
  version: string;
};
export type QuickInfoResponse = { type: 'quick-info'; info: QuickInfo | null };

export type TypeResponse =
  & { id: number }
  & (ValueResponse | CheckResponse | QuickInfoResponse | { type: 'error'; message: string });
