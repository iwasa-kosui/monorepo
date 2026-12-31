import type { JSONContent } from '@tiptap/core';
import type { List, ListItem, Nodes, PhrasingContent, Root, RootContent, Table } from 'mdast';
import type {} from 'mdast-util-mdx';
import type { MdxJsxTextElement } from 'mdast-util-mdx-jsx';
import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

type Mark = NonNullable<JSONContent['marks']>[number];

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMdx);

/** MDX として読めなければ例外を投げる */
export const parseMdx = (body: string): Root => processor.parse(body);

/** 編集画面のブロックに置き換えられない構文。最も外側のブロックごと、書かれたとおりに持つ */
class Unsupported extends Error {}

export const sliceOf = (node: Nodes, body: string): string => {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start === undefined || end === undefined) throw new Error('位置のないノードです');
  return body.slice(start, end);
};

const HTML_MARKS: Readonly<Record<string, string>> = { strong: 'bold', em: 'italic', del: 'strike' };

const text = (value: string, marks: readonly Mark[]): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 ? { marks: [...marks] } : {}),
});

const withMarks = (node: JSONContent, marks: readonly Mark[]): JSONContent =>
  marks.length > 0 ? { ...node, marks: [...marks] } : node;

const htmlMark = (node: PhrasingContent): string | undefined => {
  if (node.type !== 'mdxJsxTextElement') return undefined;
  const element = node as MdxJsxTextElement;
  return element.name !== null && element.attributes.length === 0 ? HTML_MARKS[element.name] : undefined;
};

const addMark = (marks: readonly Mark[], mark: Mark): readonly Mark[] =>
  marks.some((m) => m.type === mark.type) ? marks : [...marks, mark];

const inline = (nodes: readonly PhrasingContent[], body: string, marks: readonly Mark[] = []): JSONContent[] =>
  nodes.flatMap((node): JSONContent[] => {
    const mark = htmlMark(node);
    if (mark !== undefined) {
      return inline((node as MdxJsxTextElement).children, body, addMark(marks, { type: mark }));
    }
    switch (node.type) {
      case 'text':
        // 段落の中の改行は、表示では空白になる
        return node.value === '' ? [] : [text(node.value.replace(/[ \t]*\r?\n[ \t]*/g, ' '), marks)];
      case 'strong':
        return inline(node.children, body, addMark(marks, { type: 'bold' }));
      case 'emphasis':
        return inline(node.children, body, addMark(marks, { type: 'italic' }));
      case 'delete':
        return inline(node.children, body, addMark(marks, { type: 'strike' }));
      case 'inlineCode':
        return node.value === '' ? [] : [text(node.value.replace(/\r?\n/g, ' '), addMark(marks, { type: 'code' }))];
      case 'link':
        return inline(
          node.children,
          body,
          addMark(marks, { type: 'link', attrs: { href: node.url, title: node.title ?? null } }),
        );
      case 'image':
        return [
          withMarks({ type: 'image', attrs: { src: node.url, alt: node.alt ?? '', title: node.title ?? null } }, marks),
        ];
      case 'break':
        return [withMarks({ type: 'hardBreak' }, marks)];
      default: {
        const source = sliceOf(node, body);
        // 引用や箇条書きの中で行をまたぐと、行頭の記号が混ざって書き戻せない
        if (source.includes('\n')) throw new Unsupported();
        return [withMarks({ type: 'rawInline', attrs: { source } }, marks)];
      }
    }
  });

const withContent = (node: JSONContent, content: JSONContent[]): JSONContent =>
  content.length > 0 ? { ...node, content } : node;

const paragraph = (content: JSONContent[]): JSONContent => withContent({ type: 'paragraph' }, content);

const listItem = (item: ListItem, body: string): JSONContent => {
  const content = item.children.map((child) => block(child, body));
  // 項目の先頭には段落が要る
  return {
    type: 'listItem',
    content: content[0]?.type === 'paragraph' ? content : [{ type: 'paragraph' }, ...content],
  };
};

const list = (node: List, body: string): JSONContent => {
  const tasks = node.children.filter((item) => typeof item.checked === 'boolean').length;
  if (tasks > 0 && tasks < node.children.length) throw new Unsupported();
  const spread = node.spread === true || node.children.some((item) => item.spread === true);
  const items = node.children.map((item) => listItem(item, body));
  if (tasks > 0) {
    if (node.ordered) throw new Unsupported();
    return {
      type: 'taskList',
      attrs: { spread },
      content: items.map((item, i) => ({
        ...item,
        type: 'taskItem',
        attrs: { checked: node.children[i]?.checked === true },
      })),
    };
  }
  return node.ordered
    ? { type: 'orderedList', attrs: { start: node.start ?? 1, spread }, content: items }
    : { type: 'bulletList', attrs: { spread }, content: items };
};

const table = (node: Table, body: string): JSONContent => {
  const columns = node.children[0]?.children.length ?? 0;
  return {
    type: 'table',
    content: node.children.map((row, rowIndex) => ({
      type: 'tableRow',
      content: Array.from({ length: columns }, (_, column) => ({
        type: rowIndex === 0 ? 'tableHeader' : 'tableCell',
        attrs: { align: node.align?.[column] ?? null },
        content: [paragraph(inline(row.children[column]?.children ?? [], body))],
      })),
    })),
  };
};

const block = (node: RootContent, body: string): JSONContent => {
  switch (node.type) {
    case 'paragraph':
      return paragraph(inline(node.children, body));
    case 'heading':
      return withContent({ type: 'heading', attrs: { level: node.depth } }, inline(node.children, body));
    case 'thematicBreak':
      return { type: 'horizontalRule' };
    case 'blockquote':
      if (node.children.length === 0) throw new Unsupported();
      return { type: 'blockquote', content: node.children.map((child) => block(child, body)) };
    case 'list':
      return list(node, body);
    case 'code':
      return withContent(
        { type: 'codeBlock', attrs: { language: node.lang ?? null, meta: node.meta ?? null } },
        node.value === '' ? [] : [{ type: 'text', text: node.value }],
      );
    case 'table':
      return table(node, body);
    default:
      throw new Unsupported();
  }
};

/** 最も外側のブロック 1 つを、編集画面のブロック 1 つにする */
export const toEditorBlock = (node: RootContent, body: string): JSONContent => {
  try {
    return block(node, body);
  } catch (error) {
    if (!(error instanceof Unsupported)) throw error;
    return { type: 'rawBlock', attrs: { source: sliceOf(node, body) } };
  }
};
