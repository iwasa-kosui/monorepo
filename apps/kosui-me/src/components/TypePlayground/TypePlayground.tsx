import { useEffect, useRef, useState } from 'react';

import type { TypeEvaluation } from './evaluateType';
import type { TypeRequest, TypeResponse } from './protocol';

interface TypePlaygroundProps {
  code: string;
  /** 評価結果を表示する型エイリアスの名前。 */
  typeName?: string;
  title?: string;
  /** 型が文字列リテラル型のとき、その値がソースコードと一致するかを表示する。 */
  compareWithSource?: boolean;
}

type Status = 'loading' | 'ready' | 'failed';

const debounceMs = 150;

/** 2 つの文字列が最初に異なる位置を、1 から数えて返す。同じなら null。 */
export const firstDifference = (a: string, b: string): number | null => {
  if (a === b) {
    return null;
  }
  const shorter = Math.min(a.length, b.length);
  for (let index = 0; index < shorter; index += 1) {
    if (a[index] !== b[index]) {
      return index + 1;
    }
  }
  return shorter + 1;
};

export function TypePlayground(
  { code: initialCode, typeName = 'Q', title, compareWithSource = false }: TypePlaygroundProps,
) {
  const [code, setCode] = useState(initialCode);
  const [status, setStatus] = useState<Status>('loading');
  const [version, setVersion] = useState<string | null>(null);
  const [evaluated, setEvaluated] = useState<{ source: string; evaluation: TypeEvaluation } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const latestRef = useRef<{ id: number; source: string }>({ id: 0, source: initialCode });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof Worker === 'undefined') {
      setStatus('failed');
      return;
    }
    let worker: Worker;
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    } catch {
      setStatus('failed');
      return;
    }
    workerRef.current = worker;
    const fail = () => setStatus('failed');
    worker.addEventListener('message', (event: MessageEvent<TypeResponse>) => {
      const response = event.data;
      // 入力の途中で出した古い依頼の結果は捨てる。
      if (response.id !== latestRef.current.id) {
        return;
      }
      if (response.type === 'error') {
        fail();
        return;
      }
      setVersion(response.version);
      setEvaluated({ source: latestRef.current.source, evaluation: response.evaluation });
      setStatus('ready');
    });
    worker.addEventListener('error', fail);
    worker.addEventListener('messageerror', fail);
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const worker = workerRef.current;
      if (worker === null) {
        return;
      }
      const id = latestRef.current.id + 1;
      latestRef.current = { id, source: code };
      worker.postMessage({ id, source: code, typeName } satisfies TypeRequest);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [code, typeName]);

  // 折り返した行数に合わせて、入力欄の高さを決める。幅が変わると折り返しも変わるので、そのときも決め直す。
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea === null) {
      return;
    }
    const fit = () => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    };
    fit();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    let width = textarea.clientWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.clientWidth !== width) {
        width = textarea.clientWidth;
        fit();
      }
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [code]);

  const result = evaluated?.evaluation.result;
  const problems = evaluated?.evaluation.problems ?? [];
  const matches = evaluated !== null && result?.kind === 'string' && result.value === evaluated.source;
  const differsAt = evaluated !== null && result?.kind === 'string'
    ? firstDifference(evaluated.source, result.value)
    : null;

  return (
    <div className='my-4 rounded-2xl overflow-hidden border border-[#30363d]'>
      <div className='bg-[#161b22] px-4 py-2 text-xs text-[#8b949e] border-b border-[#30363d] flex items-center justify-between gap-4'>
        <span>{title ?? 'ソースコード'}</span>
        <span className='text-[#6e7681] shrink-0'>
          {version === null ? 'TypeScript' : `TypeScript ${version}`}
        </span>
      </div>
      <textarea
        ref={textareaRef}
        value={code}
        onChange={(event) => setCode(event.target.value)}
        aria-label='TypeScriptのソースコード'
        spellCheck={false}
        autoCapitalize='off'
        autoComplete='off'
        autoCorrect='off'
        rows={4}
        className='block w-full resize-none [field-sizing:content] bg-[#0d1117] px-4 py-4 text-sm font-mono text-[#c9d1d9] whitespace-pre-wrap break-all outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1f6feb]'
      />
      <div className='bg-[#161b22] px-4 py-2 text-xs text-[#8b949e] border-t border-b border-[#30363d] flex items-center justify-between gap-4'>
        <span>
          <span className='font-mono'>{typeName}</span> の型
        </span>
        <button
          type='button'
          onClick={() => setCode(initialCode)}
          disabled={code === initialCode}
          className='shrink-0 px-3 py-1 text-xs font-medium rounded-md border border-[#30363d] text-[#c9d1d9] hover:bg-[#21262d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors'
        >
          元に戻す
        </button>
      </div>
      <div className='bg-[#0d1117] px-4 py-3 text-sm min-h-[60px]' aria-live='polite'>
        {status === 'loading' && <div className='text-[#6e7681] italic'>TypeScriptを読み込み中...</div>}
        {status === 'failed' && <div className='text-[#f85149]'>TypeScriptを読み込めませんでした</div>}
        {status === 'ready' && evaluated !== null && result !== undefined && (
          <>
            {result.kind === 'missing' && (
              <div className='text-[#f85149]'>
                型 <span className='font-mono'>{typeName}</span> が見つかりません
              </div>
            )}
            {result.kind !== 'missing' && (
              <pre className='m-0 p-0 bg-transparent font-mono text-[#c9d1d9] whitespace-pre-wrap break-all'>
                {result.kind === 'string' ? result.value : result.text}
              </pre>
            )}
            {compareWithSource && result.kind === 'string' && (
              <div className={`mt-3 text-xs ${matches ? 'text-[#3fb950]' : 'text-[#f85149]'}`}>
                {matches
                  ? `ソースコードと一致しています（${evaluated.source.length}文字）`
                  : `ソースコードと一致していません（${differsAt}文字目から異なります）`}
              </div>
            )}
            {compareWithSource && result.kind === 'other' && (
              <div className='mt-3 text-xs text-[#f85149]'>文字列リテラル型ではありません</div>
            )}
            {problems.length > 0 && (
              <div className='mt-3 text-xs font-mono'>
                {problems.map((problem, index) => (
                  <div key={index} className='flex items-start gap-2 py-0.5'>
                    <span className='text-[#f85149] shrink-0'>●</span>
                    <span className='text-[#8b949e] shrink-0'>
                      ({problem.line},{problem.column})
                    </span>
                    <span className='text-[#c9d1d9] whitespace-pre-wrap'>{problem.message}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
