import type { JSONContent } from '@tiptap/core';
import type { AlignType, List, ListItem, PhrasingContent, RootContent, TableRow } from 'mdast';
import type { Handle, State } from 'mdast-util-to-markdown';
import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';

type MarkType = 'link' | 'bold' | 'italic' | 'strike';
type Leaf = Readonly<{ node: PhrasingContent; marks: ReadonlyMap<MarkType, Record<string, unknown>> }>;

const WRAPPING_MARKS: readonly MarkType[] = ['link', 'bold', 'italic', 'strike'];

/** 書かれたとおりに出力するノード。mdast の型にはないので html を借りる */
const raw = (value: string): PhrasingContent => ({ type: 'html', value });

const isBoundary = (char: string): boolean => char === '' || /[\s\p{P}\p{S}]/u.test(char);
const isPunctuation = (char: string): boolean => /[\p{P}\p{S}]/u.test(char);

/**
 * 「**「重要」**です」のように、括弧や句読点が記号に接していると、Markdown は太字と認識しない。
 * その場合だけ HTML のタグで書く。
 */
const attention = (marker: string, tag: string): Handle => {
  const handle: Handle = (node, _parent, state: State, info) => {
    const inner = state.containerPhrasing(node, { ...info, before: marker[0] ?? '', after: marker[0] ?? '' });
    const chars = [...inner];
    const opens = !isPunctuation(chars[0] ?? '') || isBoundary(info.before.slice(-1));
    const closes = !isPunctuation(chars.at(-1) ?? '') || isBoundary(info.after.slice(0, 1));
    // 隣の装飾の記号とつながる場合も、読み違えられる
    const touches = info.before.endsWith(marker[0] ?? '') || info.after.startsWith(marker[0] ?? '');
    return opens && closes && !touches ? `${marker}${inner}${marker}` : `<${tag}>${inner}</${tag}>`;
  };
  return Object.assign(handle, { peek: () => marker[0] });
};

/** 端末の等幅フォントでの幅。表の桁を揃えるのに使う */
const displayWidth = (value: string): number =>
  [...value].reduce(
    (sum, char) => sum + (/[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]|[\u{1f300}-\u{1faff}]/u.test(char) ? 2 : 1),
    0,
  );

const link: Handle = (node, _parent, state, info) => {
  const only = node.children.length === 1 ? node.children[0] : undefined;
  const bare = only?.type === 'text' && only.value === node.url && !node.title
    && /^https?:\/\/[\x21-\x7e]+$/.test(node.url)
    && !/[*_~<>{}()[\]\\&.,:;!?'"]$/.test(node.url) && /^\s?$/.test(info.before.slice(-1))
    && /^\s?$/.test(info.after.slice(0, 1));
  if (bare) return node.url as string;
  // ラベルの中の「]」をエスケープさせる
  const exitLink = state.enter('link');
  const exitLabel = state.enter('label');
  const label = state.containerPhrasing(node, { ...info, before: '[', after: ']' });
  exitLabel();
  exitLink();
  const url = /[\s()<>]/.test(node.url) || node.url === ''
    ? `<${(node.url as string).replace(/[<>\n]/g, (c: string) => encodeURIComponent(c))}>`
    : (node.url as string);
  const title = node.title ? ` "${(node.title as string).replace(/["\\]/g, '\\$&')}"` : '';
  return `[${label}](${url}${title})`;
};

const processor = unified()
  .use(remarkStringify, {
    bullet: '-',
    emphasis: '*',
    strong: '*',
    fence: '`',
    fences: true,
    rule: '-',
    listItemIndent: 'one',
    incrementListMarker: true,
  })
  .use(remarkGfm, { stringLength: displayWidth })
  .use(remarkMdx)
  .use(function() {
    // 拡張より後に登録して、こちらを優先させる
    const data = this.data() as { toMarkdownExtensions?: unknown[] };
    (data.toMarkdownExtensions ??= []).push({
      handlers: {
        html: Object.assign(((node) => node.value as string) as Handle, { peek: () => '<' }),
        strong: attention('**', 'strong'),
        emphasis: attention('*', 'em'),
        delete: attention('~~', 'del'),
        link: Object.assign(link, { peek: () => '[' }),
      },
    });
  });

const leafOf = (node: JSONContent): Leaf => {
  const marks = new Map<MarkType, Record<string, unknown>>();
  for (const mark of node.marks ?? []) {
    if ((WRAPPING_MARKS as readonly string[]).includes(mark.type)) marks.set(mark.type as MarkType, mark.attrs ?? {});
  }
  const attrs = node.attrs ?? {};
  switch (node.type) {
    case 'text':
      return node.marks?.some((m) => m.type === 'code')
        ? { node: { type: 'inlineCode', value: node.text ?? '' }, marks }
        : { node: { type: 'text', value: node.text ?? '' }, marks };
    case 'image':
      return {
        node: {
          type: 'image',
          url: String(attrs.src ?? ''),
          alt: String(attrs.alt ?? ''),
          title: attrs.title as string | null,
        },
        marks,
      };
    case 'hardBreak':
      return { node: { type: 'break' }, marks };
    case 'rawInline':
      return { node: raw(String(attrs.source)), marks };
    default:
      throw new Error(`書き戻せない要素です: ${node.type}`);
  }
};

const sameMark = (a: Leaf, b: Leaf, mark: MarkType): boolean =>
  b.marks.has(mark) && JSON.stringify(a.marks.get(mark)) === JSON.stringify(b.marks.get(mark));

const wrap = (mark: MarkType, attrs: Record<string, unknown>, children: PhrasingContent[]): PhrasingContent => {
  switch (mark) {
    case 'link':
      return {
        type: 'link',
        url: String(attrs.href ?? ''),
        title: (attrs.title as string | null) ?? null,
        children: children as never,
      };
    case 'bold':
      return { type: 'strong', children };
    case 'italic':
      return { type: 'emphasis', children };
    case 'strike':
      return { type: 'delete', children };
  }
};

/** 装飾の記号のすぐ内側に空白があると装飾と認識されないので、空白を外へ出す */
const hoistSpaces = (children: PhrasingContent[]): readonly [string, PhrasingContent[], string] => {
  let before = '';
  let after = '';
  const nodes = [...children];
  const first = nodes[0];
  if (first?.type === 'text') {
    const trimmed = first.value.trimStart();
    before = first.value.slice(0, first.value.length - trimmed.length);
    if (trimmed === '') nodes.shift();
    else nodes[0] = { ...first, value: trimmed };
  }
  const last = nodes.at(-1);
  if (last?.type === 'text') {
    const trimmed = last.value.trimEnd();
    after = last.value.slice(trimmed.length);
    if (trimmed === '') nodes.pop();
    else nodes[nodes.length - 1] = { ...last, value: trimmed };
  }
  return [before, nodes, after];
};

const nest = (leaves: readonly Leaf[]): PhrasingContent[] => {
  const result: PhrasingContent[] = [];
  for (let i = 0; i < leaves.length;) {
    const leaf = leaves[i] as Leaf;
    let best: Readonly<{ mark: MarkType; length: number }> | undefined;
    for (const mark of WRAPPING_MARKS) {
      if (!leaf.marks.has(mark)) continue;
      let length = 1;
      while (i + length < leaves.length && sameMark(leaf, leaves[i + length] as Leaf, mark)) length++;
      if (best === undefined || length > best.length) best = { mark, length };
    }
    if (best === undefined) {
      result.push(leaf.node);
      i++;
      continue;
    }
    const { mark, length } = best;
    const inner = nest(
      leaves.slice(i, i + length).map(({ node, marks }) => {
        const rest = new Map(marks);
        rest.delete(mark);
        return { node, marks: rest };
      }),
    );
    const [before, children, after] = mark === 'link' ? ['', inner, ''] as const : hoistSpaces(inner);
    if (before !== '') result.push({ type: 'text', value: before });
    if (children.length > 0) result.push(wrap(mark, leaf.marks.get(mark) ?? {}, [...children]));
    if (after !== '') result.push({ type: 'text', value: after });
    i += length;
  }
  return result.reduce<PhrasingContent[]>((merged, node) => {
    const previous = merged.at(-1);
    if (node.type === 'text' && previous?.type === 'text') {
      merged[merged.length - 1] = { type: 'text', value: previous.value + node.value };
    } else merged.push(node);
    return merged;
  }, []);
};

const inline = (content: readonly JSONContent[] | undefined): PhrasingContent[] => {
  const nodes = nest((content ?? []).map(leafOf));
  // 末尾の改行は表示されず、そのまま書くと次の読み込みで「\」が残る
  while (nodes.at(-1)?.type === 'break') nodes.pop();
  return nodes;
};

const isEmptyParagraph = (node: JSONContent): boolean => node.type === 'paragraph' && (node.content ?? []).length === 0;

const listItem = (item: JSONContent, spread: boolean): ListItem => {
  const [first, ...rest] = item.content ?? [];
  const children = [
    ...(first && !isEmptyParagraph(first) ? [first] : []),
    ...rest.filter((node) => !isEmptyParagraph(node)),
  ].map(toMdast);
  return {
    type: 'listItem',
    spread,
    ...(item.type === 'taskItem' ? { checked: item.attrs?.checked === true } : {}),
    children: children as ListItem['children'],
  };
};

const list = (node: JSONContent): List => {
  const spread = node.attrs?.spread === true;
  return {
    type: 'list',
    ordered: node.type === 'orderedList',
    ...(node.type === 'orderedList' ? { start: (node.attrs?.start as number | undefined) ?? 1 } : {}),
    spread,
    children: (node.content ?? []).map((item) => listItem(item, spread)),
  };
};

const tableRow = (row: JSONContent): TableRow => ({
  type: 'tableRow',
  children: (row.content ?? []).map((cell) => ({
    type: 'tableCell',
    // 表の中では改行できないので、タグで書く
    children: inline(cell.content?.[0]?.content).map((node) => node.type === 'break' ? raw('<br />') : node),
  })),
});

const toMdast = (node: JSONContent): RootContent => {
  const attrs = node.attrs ?? {};
  switch (node.type) {
    case 'paragraph':
      return { type: 'paragraph', children: inline(node.content) };
    case 'heading':
      return {
        type: 'heading',
        depth: attrs.level as 1 | 2 | 3 | 4 | 5 | 6,
        children: inline(node.content).map((child) => child.type === 'break' ? raw('<br />') : child),
      };
    case 'horizontalRule':
      return { type: 'thematicBreak' };
    case 'blockquote':
      return {
        type: 'blockquote',
        children: (node.content ?? []).filter((child) => !isEmptyParagraph(child)).map(toMdast) as never,
      };
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return list(node);
    case 'codeBlock':
      return {
        type: 'code',
        // 言語がないと、付加情報を書けない
        lang: (attrs.language as string | null) || (attrs.meta ? 'text' : null),
        meta: (attrs.meta as string | null) || null,
        value: (node.content ?? []).map((child) => child.text ?? '').join(''),
      };
    case 'table':
      return {
        type: 'table',
        align: (node.content?.[0]?.content ?? []).map((cell) => (cell.attrs?.align as AlignType) ?? null),
        children: (node.content ?? []).map(tableRow),
      };
    case 'rawBlock':
      return { type: 'html', value: String(attrs.source) };
    default:
      throw new Error(`書き戻せないブロックです: ${node.type}`);
  }
};

/** ブロック 1 つを MDX にする。中身がなければ空文字を返す */
export const stringifyBlock = (node: JSONContent): string => {
  if (isEmptyParagraph(node)) return '';
  if (node.type === 'rawBlock') return String(node.attrs?.source ?? '').trim();
  const result = processor.stringify({ type: 'root', children: [toMdast(node)] }).replace(/\n+$/, '');
  // 段落が import や export で始まると、MDX はコードとして読む
  return node.type === 'paragraph'
    ? result.replace(/^(import|export)(?=\s)/, (word) => `&#x${word.charCodeAt(0).toString(16)};${word.slice(1)}`)
    : result;
};
