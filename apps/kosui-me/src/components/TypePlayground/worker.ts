import typescript from 'typescript';

import { createTypeEvaluator } from './evaluateType';
import type { TypeRequest, TypeResponse } from './protocol';

// lib.es5.d.ts と、それが参照する 2 つだけを同梱する。
const sources = import.meta.glob<string>([
  '../../../node_modules/typescript/lib/lib.es5.d.ts',
  '../../../node_modules/typescript/lib/lib.decorators.d.ts',
  '../../../node_modules/typescript/lib/lib.decorators.legacy.d.ts',
], { query: '?raw', import: 'default', eager: true });

const libFiles: ReadonlyMap<string, string> = new Map(
  Object.entries(sources).map((
    [path, source],
  ): [string, string] => [`/${path.slice(path.lastIndexOf('/') + 1)}`, source]),
);

type Scope = {
  postMessage: (message: TypeResponse) => void;
  onmessage: ((event: MessageEvent<TypeRequest>) => void) | null;
};

const scope = self as unknown as Scope;
const evaluate = createTypeEvaluator(typescript, libFiles);

scope.onmessage = (event) => {
  const { id, source, typeName } = event.data;
  try {
    scope.postMessage({ id, type: 'evaluated', evaluation: evaluate(source, typeName), version: typescript.version });
  } catch (error) {
    scope.postMessage({ id, type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
