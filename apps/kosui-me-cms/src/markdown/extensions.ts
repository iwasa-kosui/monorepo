import { type Extensions, Node } from '@tiptap/core';
import { Code } from '@tiptap/extension-code';
import { CodeBlock } from '@tiptap/extension-code-block';
import { Image } from '@tiptap/extension-image';
import { BulletList, OrderedList, TaskItem, TaskList } from '@tiptap/extension-list';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { StarterKit } from '@tiptap/starter-kit';

/** 編集画面で扱えない MDX（コンポーネント・import・脚注など）を、書かれたとおりに持つブロック */
export const RawBlock = Node.create({
  name: 'rawBlock',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes: () => ({ source: { default: '' } }),
  parseHTML: () => [{ tag: 'div[data-raw-block]', getAttrs: (el) => ({ source: el.getAttribute('data-raw-block') }) }],
  renderHTML: ({ node }) => ['div', { 'data-raw-block': node.attrs.source as string }],
});

export const RawInline = Node.create({
  name: 'rawInline',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({ source: { default: '' } }),
  parseHTML: () => [{
    tag: 'span[data-raw-inline]',
    getAttrs: (el) => ({ source: el.getAttribute('data-raw-inline') }),
  }],
  renderHTML: ({ node }) => ['span', { 'data-raw-inline': node.attrs.source as string }, node.attrs.source as string],
});

const align = {
  align: {
    default: null,
    parseHTML: (el: HTMLElement) => el.style.textAlign || null,
    renderHTML: (attrs: Record<string, unknown>) => attrs.align ? { style: `text-align: ${String(attrs.align)}` } : {},
  },
};

/** 項目の間に空行がある箇条書きか。見た目は変えず、書き戻すときに使う */
const spread = { spread: { default: false, rendered: false } };

export const ImageNode = Image.configure({ inline: true });
/** 太字やリンクの中のコードを扱えるよう、ほかの装飾との併用を許す */
const InlineCode = Code.extend({ excludes: '' });

export const CodeBlockNode = CodeBlock.extend({
  addAttributes() {
    return { ...this.parent?.(), meta: { default: null, rendered: false } };
  },
});

export const createExtensions = (
  replace: Readonly<Partial<Record<'rawBlock' | 'image' | 'codeBlock', Extensions[number]>>> = {},
): Extensions => [
  StarterKit.configure({
    underline: false,
    code: false,
    codeBlock: false,
    bulletList: false,
    orderedList: false,
    link: { openOnClick: false, defaultProtocol: 'https' },
  }),
  BulletList.extend({
    addAttributes() {
      return { ...this.parent?.(), ...spread };
    },
  }),
  OrderedList.extend({
    addAttributes() {
      return { ...this.parent?.(), ...spread };
    },
  }),
  replace.codeBlock ?? CodeBlockNode,
  InlineCode,
  TaskList.extend({
    addAttributes() {
      return { ...this.parent?.(), ...spread };
    },
  }),
  TaskItem.configure({ nested: true }),
  replace.image ?? ImageNode,
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader.extend({
    content: 'paragraph',
    addAttributes() {
      return { ...this.parent?.(), ...align };
    },
  }),
  TableCell.extend({
    content: 'paragraph',
    addAttributes() {
      return { ...this.parent?.(), ...align };
    },
  }),
  replace.rawBlock ?? RawBlock,
  RawInline,
];
