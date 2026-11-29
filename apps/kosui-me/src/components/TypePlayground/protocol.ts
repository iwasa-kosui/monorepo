import type { TypeEvaluation } from './evaluateType';

export type TypeRequest = { id: number; source: string; typeName: string };

export type TypeResponse =
  | { id: number; type: 'evaluated'; evaluation: TypeEvaluation; version: string }
  | { id: number; type: 'error'; message: string };
