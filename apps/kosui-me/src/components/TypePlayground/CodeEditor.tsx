import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { bracketMatching, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { type Diagnostic, linter } from '@codemirror/lint';
import { Compartment, EditorState } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, hoverTooltip, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useRef, useState } from 'react';

export type EditorProblem = { from: number; to: number; message: string };
export type EditorHover = { from: number; to: number; text: string };

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language: 'typescript' | 'javascript';
  /** 読み上げ用の、編集欄の名前。 */
  label: string;
  readOnly?: boolean;
  /** いまの内容に対する問題を返す。波線で表示する。 */
  problems?: (text: string) => Promise<EditorProblem[] | null>;
  /** ポインタを重ねた位置の情報を返す。 */
  hover?: (text: string, position: number) => Promise<EditorHover | null>;
  /** 編集欄の高さの上限。超えた分は、編集欄の中でスクロールする。 */
  maxHeight?: string;
}

const fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

// Visual Studio Code の Dark+ に合わせた配色。
const theme = EditorView.theme({
  '&': { backgroundColor: '#1e1e1e', color: '#d4d4d4', fontSize: '13px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily, lineHeight: '1.5', overflow: 'auto' },
  '.cm-content': { caretColor: '#aeafad', padding: '10px 0' },
  // iOS は、16px より小さい文字の入力欄にフォーカスすると、画面を拡大する。
  '@media (pointer: coarse)': { '.cm-content': { fontSize: '16px' } },
  '.cm-line': { padding: '0 12px 0 4px' },
  '.cm-gutters': { backgroundColor: '#1e1e1e', color: '#858585', border: 'none' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '2.5em', padding: '0 8px 0 12px' },
  '.cm-activeLine': { backgroundColor: '#ffffff0a' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#c6c6c6' },
  '.cm-cursor': { borderLeftColor: '#aeafad' },
  '.cm-selectionBackground': { backgroundColor: '#264f78' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': { backgroundColor: '#264f78' },
  '.cm-matchingBracket': { backgroundColor: '#ffffff1a', outline: '1px solid #888888' },
  '.cm-tooltip': {
    backgroundColor: '#252526',
    color: '#cccccc',
    border: '1px solid #454545',
    borderRadius: '3px',
    fontFamily,
    fontSize: '12px',
  },
  '.cm-tooltip.cm-tooltip-lint': { backgroundColor: '#252526' },
  '.cm-diagnostic': { padding: '4px 8px', whiteSpace: 'pre-wrap', wordBreak: 'break-all' },
  '.cm-diagnostic-error': { borderLeft: '3px solid #f14c4c' },
  '.cm-editor-hover': {
    padding: '4px 8px',
    maxWidth: 'min(36rem, 80vw)',
    maxHeight: '12rem',
    overflow: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
  },
}, { dark: true });

const highlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.definitionKeyword, tags.operatorKeyword, tags.modifier], color: '#569cd6' },
  { tag: [tags.controlKeyword, tags.moduleKeyword], color: '#c586c0' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: '#ce9178' },
  { tag: [tags.number, tags.bool, tags.null], color: '#b5cea8' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#6a9955' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: '#4ec9b0' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#dcdcaa' },
  { tag: [tags.variableName, tags.propertyName, tags.definition(tags.variableName)], color: '#9cdcfe' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: '#d4d4d4' },
]);

/** CodeMirror による編集欄。読み込む前は、同じ内容を整形済みテキストとして表示する。 */
export function CodeEditor(
  { value, onChange, language, label, readOnly = false, problems, hover, maxHeight }: CodeEditorProps,
) {
  const parentRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [mounted, setMounted] = useState(false);
  // 拡張機能は作り直さず、いつも最新の関数を呼ぶ。
  const handlers = useRef({ onChange, problems, hover });
  handlers.current = { onChange, problems, hover };
  const compartments = useRef({ language: new Compartment(), readOnly: new Compartment() });

  useEffect(() => {
    const parent = parentRef.current;
    if (parent === null) {
      return;
    }
    const { language: languageCompartment, readOnly: readOnlyCompartment } = compartments.current;
    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          bracketMatching(),
          syntaxHighlighting(highlightStyle),
          EditorView.lineWrapping,
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', spellcheck: 'false' }),
          languageCompartment.of(javascript({ typescript: language === 'typescript' })),
          readOnlyCompartment.of(EditorState.readOnly.of(readOnly)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              handlers.current.onChange?.(update.state.doc.toString());
            }
          }),
          linter(async (target): Promise<Diagnostic[]> => {
            const text = target.state.doc.toString();
            const found = await handlers.current.problems?.(text).catch(() => null);
            if (!found || target.state.doc.toString() !== text) {
              return [];
            }
            return found.map((problem) => {
              // 幅のない範囲は波線を引けないので、1 文字分に広げる。
              const from = Math.min(problem.from, Math.max(text.length - 1, 0));
              return {
                from,
                to: Math.min(Math.max(problem.to, from + 1), text.length),
                severity: 'error',
                message: problem.message,
              };
            });
          }, { delay: 300 }),
          hoverTooltip(async (target, position) => {
            const text = target.state.doc.toString();
            const info = await handlers.current.hover?.(text, position).catch(() => null);
            if (!info || target.state.doc.toString() !== text) {
              return null;
            }
            return {
              pos: info.from,
              end: info.to,
              above: true,
              create: () => {
                const dom = document.createElement('div');
                dom.className = 'cm-editor-hover';
                dom.textContent = info.text;
                return { dom };
              },
            };
          }),
          theme,
        ],
      }),
    });
    viewRef.current = view;
    setMounted(true);
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // 編集欄は一度だけ作る。値や設定の変化は、下の effect で反映する。
  }, []);

  // 外から値が変わったとき（元に戻す、ファイルの切り替えなど）だけ、内容を置き換える。
  useEffect(() => {
    const view = viewRef.current;
    if (view !== null && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
      view.scrollDOM.scrollTop = 0;
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        compartments.current.language.reconfigure(javascript({ typescript: language === 'typescript' })),
        compartments.current.readOnly.reconfigure(EditorState.readOnly.of(readOnly)),
      ],
    });
  }, [language, readOnly]);

  return (
    <div
      ref={parentRef}
      className='bg-[#1e1e1e] [&_.cm-editor]:max-h-[var(--editor-max-height)]'
      style={{ '--editor-max-height': maxHeight ?? 'none' } as React.CSSProperties}
    >
      {!mounted && (
        <pre
          className='m-0 overflow-auto bg-[#1e1e1e] px-4 py-2.5 font-mono text-[13px] leading-normal text-[#d4d4d4] whitespace-pre-wrap break-all'
          style={{ maxHeight }}
        >
          {value}
        </pre>
      )}
    </div>
  );
}
