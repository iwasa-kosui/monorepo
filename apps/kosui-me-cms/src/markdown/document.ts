import { getSchema, type JSONContent } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';

import { createExtensions } from './extensions.ts';
import { parseMdx, toEditorBlock } from './parse.ts';
import { stringifyBlock } from './stringify.ts';

const schema = getSchema(createExtensions());

type OriginalBlock = Readonly<{ key: string; source: string; gap: string }>;

/** 開いたときの本文。編集しなかったブロックを、元の書き方のまま書き戻すために持つ */
export type Original = Readonly<{ head: string; blocks: readonly OriginalBlock[] }>;

/** 属性の既定値などを編集画面と揃え、同じ内容なら同じ文字列になるようにする */
export const normalize = (block: JSONContent): JSONContent => Node.fromJSON(schema, block).toJSON() as JSONContent;

const keyOf = (block: JSONContent): string => JSON.stringify(normalize(block));

export const openBody = (body: string): Readonly<{ doc: JSONContent; original: Original }> => {
  const { children } = parseMdx(body);
  const blocks = children.map((node) => normalize(toEditorBlock(node, body)));
  const starts = children.map((node) => node.position?.start.offset ?? 0);
  const ends = children.map((node) => node.position?.end.offset ?? 0);
  return {
    doc: { type: 'doc', content: blocks.length > 0 ? blocks : [{ type: 'paragraph' }] },
    original: {
      head: children.length > 0 ? body.slice(0, starts[0]) : '\n',
      blocks: blocks.map((block, i) => ({
        key: JSON.stringify(block),
        source: body.slice(starts[i], ends[i]),
        gap: body.slice(ends[i], starts[i + 1] ?? body.length),
      })),
    },
  };
};

const LISTS = new Set(['bulletList', 'orderedList', 'taskList']);

/** 同じ種類の箇条書きが隣り合うと、Markdown では 1 つの箇条書きになる。先にまとめておく */
const mergeLists = (blocks: readonly JSONContent[]): JSONContent[] =>
  blocks.reduce<JSONContent[]>((merged, block) => {
    const previous = merged.at(-1);
    if (previous && LISTS.has(block.type ?? '') && isSameList(previous, block)) {
      merged[merged.length - 1] = { ...previous, content: [...(previous.content ?? []), ...(block.content ?? [])] };
    } else merged.push(block);
    return merged;
  }, []);

const isSameList = (a: JSONContent, b: JSONContent): boolean =>
  LISTS.has(a.type ?? '') && (a.type === 'orderedList') === (b.type === 'orderedList') && a.type === b.type;

export const saveBody = (doc: JSONContent, original: Original): string => {
  const content = doc.content ?? [];
  const keys = new Set(original.blocks.map(({ key }) => key));
  // 元からあるブロックだけなら、元の区切り方を尊重する
  const blocks = content.every((block) => keys.has(keyOf(block))) ? content : mergeLists(content);
  const used = new Set<number>();
  let previous = -1;
  let result = '';
  let gap = original.head;
  for (const block of blocks) {
    const key = keyOf(block);
    const matches = (i: number) => original.blocks[i]?.key === key && !used.has(i);
    const index = matches(previous + 1) ? previous + 1 : original.blocks.findIndex((_, i) => matches(i));
    const source = index >= 0 ? original.blocks[index]?.source ?? '' : stringifyBlock(block);
    if (source === '') continue;
    if (result !== '' && index !== previous + 1) gap = '\n\n';
    result += gap + source;
    gap = index >= 0 ? original.blocks[index]?.gap ?? '\n\n' : '\n\n';
    if (index >= 0) used.add(index);
    previous = index >= 0 ? index : -2;
  }
  const tail = previous === original.blocks.length - 1 && previous >= 0 ? gap : '\n';
  return result === '' ? '\n' : result + tail;
};
