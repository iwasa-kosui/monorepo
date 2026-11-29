import { useEffect, useRef, useState } from 'react';

import type { TypeEvaluation } from './evaluateType';
import { evaluateInWorker } from './typeClient';

interface TypePlaygroundProps {
  code: string;
  /** 評価結果を表示する型エイリアスの名前。 */
  typeName?: string;
  title?: string;
  /** 型が文字列リテラル型のとき、その値がソースコードと一致するかを表示する。 */
  compareWithSource?: boolean;
  /** 型が文字列リテラル型のとき、その値をソースコードに置き換えるボタンを表示する。 */
  applyResult?: boolean;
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
  { code: initialCode, typeName = 'Q', title, compareWithSource = false, applyResult = false }: TypePlaygroundProps,
) {
  const [code, setCode] = useState(initialCode);
  const [status, setStatus] = useState<Status>('loading');
  const [version, setVersion] = useState<string | null>(null);
  const [evaluated, setEvaluated] = useState<{ source: string; evaluation: TypeEvaluation } | null>(null);
  // 評価結果をソースコードに置き換えた回数。手で編集したら数え直す。
  const [applied, setApplied] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      evaluateInWorker(code, typeName).then(
        (outcome) => {
          // 入力の途中で出した古い依頼の結果は捨てる。
          if (cancelled) {
            return;
          }
          setVersion(outcome.version);
          setEvaluated({ source: code, evaluation: outcome.evaluation });
          setStatus('ready');
        },
        () => {
          if (!cancelled) {
            setStatus('failed');
          }
        },
      );
    }, debounceMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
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

  // 表示中の評価結果が、いまのソースコードに対するもので、ソースコードと異なるときだけ置き換えられる。
  const applicable = status === 'ready' && evaluated !== null && evaluated.source === code && result?.kind === 'string'
      && result.value !== code
    ? result.value
    : null;
  const buttonClass =
    'px-3 py-1 text-xs font-medium rounded-md border border-[#30363d] text-[#c9d1d9] hover:bg-[#21262d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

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
        onChange={(event) => {
          setCode(event.target.value);
          setApplied(0);
        }}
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
        <span className='flex shrink-0 items-center gap-2'>
          {applyResult && (
            <button
              type='button'
              onClick={() => {
                if (applicable !== null) {
                  setCode(applicable);
                  setApplied((count) => count + 1);
                }
              }}
              disabled={applicable === null}
              className={buttonClass}
            >
              型をソースコードにする
            </button>
          )}
          <button
            type='button'
            onClick={() => {
              setCode(initialCode);
              setApplied(0);
            }}
            disabled={code === initialCode && applied === 0}
            className={buttonClass}
          >
            元に戻す
          </button>
        </span>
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
            {applyResult && applied > 0 && (
              <div className={`mt-3 text-xs ${code === initialCode ? 'text-[#3fb950]' : 'text-[#8b949e]'}`}>
                {code === initialCode
                  ? `${applied}回で、最初のソースコードに戻りました`
                  : `評価結果をソースコードにした回数: ${applied}回`}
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
