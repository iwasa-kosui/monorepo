import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  Bold,
  Code,
  CodeXml,
  Heading2,
  Heading3,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  Minus,
  Quote,
  Redo2,
  Shapes,
  Strikethrough,
  Table,
  Undo2,
} from 'lucide-react';

type Action = Readonly<{
  label: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  active?: boolean;
  disabled?: boolean;
}>;

export const Toolbar = (
  props: Readonly<{ editor: Editor; onLink: () => void; onImage: () => void; onFigure: () => void }>,
) => {
  const { editor } = props;
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      undo: e.can().undo(),
      redo: e.can().redo(),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      table: e.isActive('table'),
      list: e.isActive('listItem') || e.isActive('taskItem'),
    }),
  });
  const item = editor.isActive('taskItem') ? 'taskItem' : 'listItem';

  const actions: readonly Action[] = [
    { label: '元に戻す', icon: Undo2, run: (e) => e.chain().focus().undo().run(), disabled: !state.undo },
    { label: 'やり直す', icon: Redo2, run: (e) => e.chain().focus().redo().run(), disabled: !state.redo },
    ...(state.list
      ? [
        { label: '字下げを戻す', icon: IndentDecrease, run: (e: Editor) => e.chain().focus().liftListItem(item).run() },
        { label: '字下げする', icon: IndentIncrease, run: (e: Editor) => e.chain().focus().sinkListItem(item).run() },
      ]
      : []),
    {
      label: '大見出し',
      icon: Heading2,
      run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
      active: state.h2,
    },
    {
      label: '小見出し',
      icon: Heading3,
      run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
      active: state.h3,
    },
    { label: '太字', icon: Bold, run: (e) => e.chain().focus().toggleBold().run(), active: state.bold },
    { label: 'リンク', icon: Link, run: props.onLink, active: state.link },
    { label: '箇条書き', icon: List, run: (e) => e.chain().focus().toggleBulletList().run(), active: state.bullet },
    {
      label: '番号付きの箇条書き',
      icon: ListOrdered,
      run: (e) => e.chain().focus().toggleOrderedList().run(),
      active: state.ordered,
    },
    { label: '画像', icon: ImagePlus, run: props.onImage },
    { label: 'コード', icon: Code, run: (e) => e.chain().focus().toggleCode().run(), active: state.code },
    {
      label: 'コードブロック',
      icon: CodeXml,
      run: (e) => e.chain().focus().toggleCodeBlock().run(),
      active: state.codeBlock,
    },
    { label: '引用', icon: Quote, run: (e) => e.chain().focus().toggleBlockquote().run(), active: state.quote },
    {
      label: 'チェックリスト',
      icon: ListChecks,
      run: (e) => e.chain().focus().toggleTaskList().run(),
      active: state.task,
    },
    { label: '斜体', icon: Italic, run: (e) => e.chain().focus().toggleItalic().run(), active: state.italic },
    {
      label: '打ち消し線',
      icon: Strikethrough,
      run: (e) => e.chain().focus().toggleStrike().run(),
      active: state.strike,
    },
    {
      label: '表',
      icon: Table,
      run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
      disabled: state.table,
    },
    { label: '区切り線', icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
    { label: '図・コンポーネント', icon: Shapes, run: props.onFigure },
  ];

  const tableActions: readonly Readonly<{ label: string; run: () => void }>[] = [
    { label: '行を追加', run: () => editor.chain().focus().addRowAfter().run() },
    { label: '列を追加', run: () => editor.chain().focus().addColumnAfter().run() },
    { label: '行を削除', run: () => editor.chain().focus().deleteRow().run() },
    { label: '列を削除', run: () => editor.chain().focus().deleteColumn().run() },
    { label: '表を削除', run: () => editor.chain().focus().deleteTable().run() },
  ];

  return (
    // 押したときに本文のフォーカスを奪うと、キーボードが閉じてしまう
    <div className='toolbar' role='toolbar' aria-label='書式' onMouseDown={(event) => event.preventDefault()}>
      {state.table && (
        <div className='toolbar-row'>
          {tableActions.map(({ label, run }) => (
            <button key={label} type='button' className='text-button' onClick={run}>{label}</button>
          ))}
        </div>
      )}
      <div className='toolbar-row'>
        {actions.map(({ label, icon: Icon, run, active, disabled }) => (
          <button
            key={label}
            type='button'
            aria-label={label}
            title={label}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => run(editor)}
          >
            <Icon aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
};
