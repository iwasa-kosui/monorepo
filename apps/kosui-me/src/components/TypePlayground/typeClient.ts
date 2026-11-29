import type { TypeEvaluation } from './evaluateType';
import type { TypeRequest, TypeResponse } from './protocol';

export type TypeOutcome = { evaluation: TypeEvaluation; version: string };

type Pending = { resolve: (outcome: TypeOutcome) => void; reject: (error: Error) => void };

// ページ内のすべてのプレイグラウンドが、1 つの Worker を共有する。
// Worker は TypeScript 本体を読み込むので、プレイグラウンドごとに作らない。
let worker: Worker | null = null;
let broken = false;
let nextId = 0;
const pending = new Map<number, Pending>();

const fail = (message: string): void => {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const entry of pending.values()) {
    entry.reject(new Error(message));
  }
  pending.clear();
};

const ensureWorker = (): Worker => {
  if (worker !== null) {
    return worker;
  }
  if (broken || typeof Worker === 'undefined') {
    throw new Error('Worker is not available');
  }
  const created = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  created.addEventListener('message', (event: MessageEvent<TypeResponse>) => {
    const response = event.data;
    const entry = pending.get(response.id);
    pending.delete(response.id);
    if (entry === undefined) {
      return;
    }
    if (response.type === 'error') {
      entry.reject(new Error(response.message));
      return;
    }
    entry.resolve({ evaluation: response.evaluation, version: response.version });
  });
  created.addEventListener('error', () => fail('Worker failed'));
  created.addEventListener('messageerror', () => fail('Worker message failed'));
  worker = created;
  return created;
};

/** ソースコードを Worker で型検査して、型エイリアスの評価結果を得る。 */
export const evaluateInWorker = (source: string, typeName: string): Promise<TypeOutcome> =>
  new Promise((resolve, reject) => {
    try {
      const target = ensureWorker();
      nextId += 1;
      pending.set(nextId, { resolve, reject });
      target.postMessage({ id: nextId, source, typeName } satisfies TypeRequest);
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
