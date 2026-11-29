import type { CheckResponse, QuickInfoResponse, TypeRequest, TypeResponse, ValueResponse } from './protocol';
import type { QuickInfo } from './typeService';

type Pending = { resolve: (response: TypeResponse) => void; reject: (error: Error) => void };
type Body = TypeRequest extends infer Request ? Request extends unknown ? Omit<Request, 'id'> : never : never;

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
    entry.resolve(response);
  });
  created.addEventListener('error', () => fail('Worker failed'));
  created.addEventListener('messageerror', () => fail('Worker message failed'));
  worker = created;
  return created;
};

const request = <Type extends TypeResponse['type']>(
  body: Body,
  type: Type,
): Promise<Extract<TypeResponse, { type: Type }>> =>
  new Promise((resolve, reject) => {
    try {
      const target = ensureWorker();
      nextId += 1;
      pending.set(nextId, {
        resolve: (response) => {
          if (response.type === type) {
            resolve(response as Extract<TypeResponse, { type: Type }>);
          } else {
            reject(new Error(`Unexpected response: ${response.type}`));
          }
        },
        reject,
      });
      target.postMessage({ ...body, id: nextId } as TypeRequest);
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });

const playgroundFile = 'playground.ts';

/** ソースコード 1 つを型検査して、型エイリアスの評価結果を得る。 */
export const evaluateInWorker = (source: string, typeName: string): Promise<ValueResponse> =>
  request({ type: 'value', files: { [playgroundFile]: source }, file: playgroundFile, typeName }, 'value');

/** ファイル一式を型検査して、型のテストの結果と、各ファイルの問題と、型エイリアスの評価結果を得る。 */
export const checkInWorker = (
  files: Record<string, string>,
  testFile: string,
  valueOf: { file: string; typeName: string },
): Promise<CheckResponse> => request({ type: 'check', files, testFile, valueOf }, 'check');

/** 指定した位置の型の情報を得る。エディタでポインタを重ねたときの表示に使う。 */
export const quickInfoInWorker = async (
  files: Record<string, string>,
  file: string,
  position: number,
): Promise<QuickInfo | null> => {
  const response: QuickInfoResponse = await request({ type: 'quick-info', files, file, position }, 'quick-info');
  return response.info;
};
