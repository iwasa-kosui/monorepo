import { useEffect, useState } from 'react';

import { useQuickJS } from '../CodePlayground/useQuickJS';
import { CodeEditor } from '../TypePlayground/CodeEditor';
import { evaluateInWorker } from '../TypePlayground/typeClient';

interface RelayPlaygroundProps {
  /** 型 Q を評価すると、javascript と同じ文字列になるソースコード。 */
  typescript: string;
  /** 実行すると、typescript と同じ文字列を出力するプログラム。 */
  javascript: string;
  /** 入力欄と結果の高さの上限（行数）。超えた分は、それぞれの中でスクロールする。 */
  maxLines?: number;
}

type Language = 'typescript' | 'javascript';

/** いまのソースコードを評価、または実行した結果。output は、次のソースコードになる文字列。 */
type Outcome = { source: string; language: Language; output: string | null; messages: string[] };

const debounceMs = 150;

const stages: { language: Language; label: string; resultLabel: string }[] = [
  { language: 'typescript', label: 'TypeScriptの型', resultLabel: 'Q の型' },
  { language: 'javascript', label: 'JavaScript', resultLabel: '実行結果' },
];

/** TypeScript の型の評価と、JavaScript の実行を交互に行い、結果を次のソースコードにする。 */
export function RelayPlayground({ typescript, javascript, maxLines = 8 }: RelayPlaygroundProps) {
  const [source, setSource] = useState(typescript);
  const [language, setLanguage] = useState<Language>('typescript');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  // 結果をソースコードに置き換えた回数。手で編集したら数え直す。
  const [applied, setApplied] = useState(0);
  const { evalCode } = useQuickJS();

  useEffect(() => {
    let cancelled = false;
    const finish = (output: string | null, messages: string[]): void => {
      if (!cancelled) {
        setOutcome({ source, language, output, messages });
        setFailed(false);
      }
    };
    const fail = (): void => {
      if (!cancelled) {
        setFailed(true);
      }
    };
    const timer = setTimeout(() => {
      if (language === 'typescript') {
        evaluateInWorker(source, 'Q').then(({ result, problems, version: typescriptVersion }) => {
          if (!cancelled) {
            setVersion(typescriptVersion);
          }
          finish(
            result.kind === 'string' ? result.value : null,
            [
              ...(result.kind === 'missing' ? ['型 Q が見つかりません'] : []),
              ...(result.kind === 'other' ? [`文字列リテラル型ではありません: ${result.text}`] : []),
              ...problems.map((problem) => `(${problem.line},${problem.column}) ${problem.message}`),
            ],
          );
        }, fail);
      } else {
        evalCode(source).then(({ logs, error }) => {
          // console.log は、1 回の呼び出しごとに末尾へ改行を付けて出力する。
          finish(logs.length === 0 ? null : logs.map((line) => `${line}\n`).join(''), error === null ? [] : [error]);
        }, fail);
      }
    }, debounceMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source, language, evalCode]);

  // 表示中の結果が、いまのソースコードに対するものであるときだけ、次のソースコードにできる。
  const current = outcome !== null && outcome.source === source && outcome.language === language ? outcome : null;
  const next = current?.output ?? null;
  const stage = stages.find((candidate) => candidate.language === language);
  const returned = applied > 0 && language === 'typescript' && source === typescript;
  const pristine = applied === 0 && language === 'typescript' && source === typescript;

  const maxHeight = (padding: string): string => `calc(${maxLines} * 1.25rem + ${padding})`;
  const buttonClass =
    'px-3 py-1 text-xs font-medium rounded-md border border-[#3c3c3c] text-[#cccccc] hover:bg-[#37373d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

  return (
    <div className='my-4 rounded-xl overflow-hidden border border-[#3c3c3c]'>
      <div className='bg-[#252526] px-4 py-2 text-xs text-[#8b949e] border-b border-[#3c3c3c] flex items-center justify-between gap-4'>
        <div role='list' className='flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]'>
          {stages.map((candidate, index) => (
            <div key={candidate.language} role='listitem' className='flex items-center gap-1.5'>
              {index > 0 && <span className='text-[#484f58]' aria-hidden='true'>⇄</span>}
              <span
                className={`rounded-full border px-2 py-0.5 transition-colors ${
                  candidate.language === language
                    ? 'border-[#1f6feb] bg-[#1f6feb] font-bold text-white'
                    : 'border-[#3c3c3c] text-[#8b949e]'
                }`}
                aria-current={candidate.language === language ? 'step' : undefined}
              >
                {candidate.label}
              </span>
            </div>
          ))}
        </div>
        <span className='hidden sm:inline text-[#6e7681] shrink-0'>
          {language === 'javascript' ? 'QuickJS' : version === null ? 'TypeScript' : `TypeScript ${version}`}
        </span>
      </div>
      <CodeEditor
        value={source}
        onChange={(text) => {
          // 編集欄は、外から内容を置き換えたときも変更を知らせる。手で編集したときだけ数え直す。
          if (text !== source) {
            setSource(text);
            setApplied(0);
          }
        }}
        language={language}
        label='リレーするソースコード'
        maxHeight={maxHeight('1.25rem')}
      />
      <div className='bg-[#252526] px-4 py-2 text-xs text-[#8b949e] border-t border-b border-[#3c3c3c] flex flex-wrap items-center justify-between gap-x-3 gap-y-2'>
        <span className='shrink-0 whitespace-nowrap'>{stage?.resultLabel}</span>
        <span className='flex items-center gap-2'>
          <button
            type='button'
            className={buttonClass}
            disabled={next === null}
            onClick={() => {
              if (next === null) {
                return;
              }
              setSource(next);
              setLanguage(language === 'typescript' ? 'javascript' : 'typescript');
              setApplied((count) => count + 1);
            }}
          >
            結果をソースコードにする
          </button>
          <button
            type='button'
            className={buttonClass}
            disabled={pristine}
            onClick={() => {
              setSource(typescript);
              setLanguage('typescript');
              setApplied(0);
            }}
          >
            元に戻す
          </button>
        </span>
      </div>
      <div
        className='bg-[#1e1e1e] px-4 py-3 text-sm min-h-[60px] overflow-y-auto'
        style={{ maxHeight: maxHeight('3.5rem') }}
        aria-live='polite'
      >
        {failed && <div className='text-[#f85149]'>評価、または実行の準備に失敗しました</div>}
        {!failed && current === null && <div className='text-[#6e7681] italic'>読み込み中...</div>}
        {!failed && current !== null && (
          <>
            {current.output !== null && (
              <pre className='m-0 p-0 bg-transparent font-mono leading-5 text-[#cccccc] whitespace-pre-wrap break-all'>
                {current.output}
              </pre>
            )}
            {current.output === null && current.messages.length === 0 && (
              <div className='text-[#6e7681] italic'>(出力なし)</div>
            )}
            {current.messages.map((message, index) => (
              <div key={index} className='mt-1 text-xs font-mono text-[#f85149] whitespace-pre-wrap'>{message}</div>
            ))}
          </>
        )}
      </div>
      <div className='bg-[#252526] px-4 py-2 text-xs border-t border-[#3c3c3c] min-h-[2.25rem]'>
        {returned
          ? <span className='text-[#3fb950]'>{applied}回で、最初のソースコードに戻りました</span>
          : current !== null && current.output !== null && language === 'typescript' && current.output === javascript
          ? <span className='text-[#8b949e]'>評価結果は、JavaScriptのプログラムです</span>
          : current !== null && current.output !== null && language === 'javascript' && current.output === typescript
          ? <span className='text-[#8b949e]'>実行結果は、最初のTypeScriptのソースコードです</span>
          : <span className='text-[#6e7681]'>&nbsp;</span>}
      </div>
    </div>
  );
}
