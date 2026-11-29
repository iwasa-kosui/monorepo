import { useCallback, useEffect, useState } from 'react';

import { CodeEditor, type EditorHover, type EditorProblem } from './CodeEditor';
import type { CheckResponse } from './protocol';
import { checkInWorker, quickInfoInWorker } from './typeClient';
import type { TypeProblem } from './typeService';
import { typeTestFor } from './virtualModules';

interface TypeTestWorkbenchProps {
  /** 編集できるファイルの、最初の内容。 */
  code: string;
  /** 編集できるファイルの名前。 */
  fileName?: string;
  /** ソースコードと一致するかを検査する、型エイリアスの名前。 */
  typeName?: string;
}

type Panel = 'tests' | 'type';

const debounceMs = 250;
const maxMessageLength = 320;

const shorten = (message: string): string =>
  message.length > maxMessageLength ? `${message.slice(0, maxMessageLength)}…` : message;
const count = (value: number, noun: string): string => `${value} ${noun}${value === 1 ? '' : 's'}`;

function FileIcon() {
  return (
    <span
      className='flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-[#3178c6] text-[8px] font-bold leading-none text-white'
      aria-hidden='true'
    >
      TS
    </span>
  );
}

/** vitest の型のテストの出力に合わせた、テスト結果の表示。 */
function TestOutput({ check, testFile }: { check: CheckResponse; testFile: string }) {
  const { tests, otherProblems } = check.run;
  const failed = tests.filter((test) => test.errors.length > 0);
  const location = (problem: TypeProblem): string => `${problem.file}:${problem.line}:${problem.column}`;
  return (
    <div className='font-mono text-xs leading-5 text-[#cccccc] whitespace-pre-wrap break-all'>
      <div>
        <span className={failed.length > 0 ? 'text-[#f14c4c]' : 'text-[#3fb950]'}>
          {failed.length > 0 ? ' ❯ ' : ' ✓ '}
        </span>
        <span className='bg-[#3178c6] px-1 text-white'>TS</span> {testFile}{' '}
        <span className='text-[#8b949e]'>
          ({count(tests.length, 'test')}
          {failed.length > 0 && <span className='text-[#f14c4c]'>{` | ${failed.length} failed`}</span>})
        </span>
      </div>
      {tests.map((test, index) => (
        <div key={index}>
          {test.errors.length > 0
            ? <span className='text-[#f14c4c]'>{'   × '}</span>
            : <span className='text-[#3fb950]'>{'   ✓ '}</span>}
          {test.name}
        </div>
      ))}
      {failed.map((test, index) => (
        <div key={index} className='mt-3'>
          <div>
            <span className='bg-[#f14c4c] px-1 font-bold text-white'>FAIL</span> {testFile}:{test.line} &gt; {test.name}
          </div>
          {test.errors.map((problem, problemIndex) => (
            <div key={problemIndex}>
              <div className='text-[#f14c4c]'>TypeCheckError: {shorten(problem.message)}</div>
              <div className='text-[#8b949e]'>{` ❯ ${location(problem)}`}</div>
            </div>
          ))}
        </div>
      ))}
      {otherProblems.map((problem, index) => (
        <div key={index} className='mt-3'>
          <div>
            <span className='bg-[#f14c4c] px-1 font-bold text-white'>ERROR</span> {location(problem)}
          </div>
          <div className='text-[#f14c4c]'>{shorten(problem.message)}</div>
        </div>
      ))}
      <div className='mt-3'>
        <span className='text-[#8b949e]'>{' Test Files  '}</span>
        {failed.length > 0
          ? <span className='font-bold text-[#f14c4c]'>1 failed</span>
          : <span className='font-bold text-[#3fb950]'>1 passed</span>}
        <span className='text-[#8b949e]'>{' (1)'}</span>
      </div>
      <div>
        <span className='text-[#8b949e]'>{'      Tests  '}</span>
        {failed.length > 0 && <span className='font-bold text-[#f14c4c]'>{`${failed.length} failed`}</span>}
        {failed.length > 0 && failed.length < tests.length && <span className='text-[#8b949e]'>{' | '}</span>}
        {failed.length < tests.length && (
          <span className='font-bold text-[#3fb950]'>{`${tests.length - failed.length} passed`}</span>
        )}
        <span className='text-[#8b949e]'>{` (${tests.length})`}</span>
      </div>
      <div>
        <span className='text-[#8b949e]'>{'Type Errors  '}</span>
        {otherProblems.length > 0
          ? <span className='font-bold text-[#f14c4c]'>{count(otherProblems.length, 'error')}</span>
          : <span className='text-[#8b949e]'>no errors</span>}
      </div>
    </div>
  );
}

/**
 * エディタで TypeScript のファイルを編集し、vitest の型のテストで検査する。
 * テストファイルは、編集中のソースコードを文字列リテラル型として埋め込んで、その場で作る。
 * ブラウザでは vitest を実行できないので、テストファイルを TypeScript で型検査して合否を判定する。
 */
export function TypeTestWorkbench({ code, fileName = 'quine.ts', typeName = 'Q' }: TypeTestWorkbenchProps) {
  const testFile = fileName.replace(/\.ts$/, '.test-d.ts');
  const [source, setSource] = useState(code);
  const [active, setActive] = useState(fileName);
  const [panel, setPanel] = useState<Panel>('tests');
  const [checked, setChecked] = useState<{ source: string; check: CheckResponse } | null>(null);
  const [failed, setFailed] = useState(false);

  const filesFor = useCallback(
    (text: string): Record<string, string> => ({ [fileName]: text, [testFile]: typeTestFor(fileName, typeName, text) }),
    [fileName, testFile, typeName],
  );
  const testSource = typeTestFor(fileName, typeName, source);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      checkInWorker(filesFor(source), testFile, { file: fileName, typeName }).then(
        (check) => {
          if (!cancelled) {
            setChecked({ source, check });
            setFailed(false);
          }
        },
        () => {
          if (!cancelled) {
            setFailed(true);
          }
        },
      );
    }, debounceMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source, filesFor, testFile, fileName, typeName]);

  // 編集欄に表示しているファイルの問題と、ポインタを重ねた位置の型の情報を、編集欄へ渡す。
  const problems = useCallback(async (text: string): Promise<EditorProblem[] | null> => {
    const files = active === fileName ? filesFor(text) : filesFor(source);
    const check = await checkInWorker(files, testFile, { file: fileName, typeName });
    return check.problems[active] ?? [];
  }, [active, fileName, filesFor, source, testFile, typeName]);
  const hover = useCallback(async (text: string, position: number): Promise<EditorHover | null> => {
    const files = active === fileName ? filesFor(text) : filesFor(source);
    return quickInfoInWorker(files, active, position);
  }, [active, fileName, filesFor, source]);

  const check = checked?.check ?? null;
  const problemCount = check === null
    ? 0
    : Object.values(check.problems).reduce((total, list) => total + list.length, 0);
  const status = check === null ? '…' : problemCount > 0 ? '× テスト失敗' : '✓ テスト成功';

  const tabClass = (selected: boolean): string =>
    `flex shrink-0 items-center gap-1.5 border-r border-[#252526] px-3 py-2 text-xs transition-colors ${
      selected
        ? 'bg-[#1e1e1e] text-white shadow-[inset_0_1px_0_#0078d4]'
        : 'bg-[#2d2d2d] text-[#969696] hover:text-[#cccccc]'
    }`;
  const panelTabClass = (selected: boolean): string =>
    `border-b px-1 py-1.5 text-[11px] uppercase tracking-wide transition-colors ${
      selected ? 'border-[#e7e7e7] text-[#e7e7e7]' : 'border-transparent text-[#969696] hover:text-[#e7e7e7]'
    }`;

  return (
    <div className='my-4 rounded-xl overflow-hidden border border-[#3c3c3c] bg-[#1e1e1e]'>
      <div className='flex items-stretch bg-[#252526]'>
        <div role='tablist' aria-label='ファイル' className='flex min-w-0 overflow-x-auto'>
          {[fileName, testFile].map((file) => (
            <button
              key={file}
              type='button'
              role='tab'
              aria-selected={active === file}
              className={tabClass(active === file)}
              onClick={() => setActive(file)}
            >
              <FileIcon />
              <span className='whitespace-nowrap font-mono'>{file}</span>
              {file === testFile && <span className='hidden sm:inline text-[10px] text-[#969696]'>自動生成</span>}
            </button>
          ))}
        </div>
        <button
          type='button'
          className='ml-auto shrink-0 px-3 text-[11px] text-[#cccccc] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
          disabled={source === code}
          onClick={() => {
            setSource(code);
            setActive(fileName);
          }}
        >
          元に戻す
        </button>
      </div>

      <div role='tabpanel'>
        <CodeEditor
          value={active === fileName ? source : testSource}
          onChange={active === fileName ? setSource : undefined}
          language='typescript'
          label={active}
          readOnly={active !== fileName}
          problems={problems}
          hover={hover}
          maxHeight='16rem'
        />
      </div>

      <div className='border-t border-[#3c3c3c]'>
        <div role='tablist' aria-label='パネル' className='flex items-center gap-4 px-4'>
          <button
            type='button'
            role='tab'
            aria-selected={panel === 'tests'}
            className={panelTabClass(panel === 'tests')}
            onClick={() => setPanel('tests')}
          >
            テスト結果
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={panel === 'type'}
            className={panelTabClass(panel === 'type')}
            onClick={() => setPanel('type')}
          >
            {typeName} の型
          </button>
        </div>
        <div role='tabpanel' className='max-h-[16rem] min-h-[8.5rem] overflow-y-auto px-4 py-3' aria-live='polite'>
          {failed && <div className='text-xs text-[#f14c4c]'>TypeScriptを読み込めませんでした</div>}
          {!failed && check === null && <div className='text-xs italic text-[#969696]'>TypeScriptを読み込み中...</div>}
          {!failed && check !== null && panel === 'tests' && <TestOutput check={check} testFile={testFile} />}
          {!failed && check !== null && panel === 'type' && (
            <pre className='m-0 bg-transparent p-0 font-mono text-xs leading-5 text-[#cccccc] whitespace-pre-wrap break-all'>
              {check.value.kind === 'string'
                ? check.value.value
                : check.value.kind === 'other'
                ? check.value.text
                : `型 ${typeName} が見つかりません`}
            </pre>
          )}
        </div>
      </div>

      <div className='flex items-center justify-between gap-4 bg-[#007acc] px-3 py-0.5 text-[11px] text-white'>
        <span className='flex items-center gap-3'>
          <span>{status}</span>
          <span>問題 {problemCount}</span>
        </span>
        <span>{check === null ? 'TypeScript' : `TypeScript ${check.version}`}</span>
      </div>
    </div>
  );
}
