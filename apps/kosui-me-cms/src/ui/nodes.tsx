import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps, ReactNodeViewRenderer } from '@tiptap/react';
import { Blocks, ChartNoAxesColumn } from 'lucide-react';

import { displayUrl } from '../image.ts';
import { CodeBlockNode, createExtensions, ImageNode, RawBlock } from '../markdown/extensions.ts';

/** 編集画面の中の部品がタップされたことを、シートを出す側へ伝える */
export type EditTarget = Readonly<{ kind: 'image' | 'raw'; pos: number }>;
const EDIT_EVENT = 'cms:edit-node';

export const onEditNode = (listener: (target: EditTarget) => void): () => void => {
  const handle = (event: Event) => listener((event as CustomEvent<EditTarget>).detail);
  window.addEventListener(EDIT_EVENT, handle);
  return () => window.removeEventListener(EDIT_EVENT, handle);
};

const edit = (kind: EditTarget['kind'], getPos: ReactNodeViewProps['getPos']) => {
  const pos = getPos();
  if (pos !== undefined) window.dispatchEvent(new CustomEvent<EditTarget>(EDIT_EVENT, { detail: { kind, pos } }));
};

const describeRaw = (source: string): Readonly<{ label: string; detail: string }> => {
  const figure = /^<Figure\s+name="([^"]+)"\s*\/>$/.exec(source.trim());
  if (figure) return { label: '図', detail: figure[1] ?? '' };
  if (/^(?:import|export)\s/.test(source)) return { label: 'コンポーネントの読み込み', detail: source };
  const tag = /^<([\w.]+)/.exec(source.trim());
  return { label: tag?.[1] ?? 'MDX', detail: source };
};

const RawBlockView = ({ node, getPos, selected }: ReactNodeViewProps) => {
  const { label, detail } = describeRaw(node.attrs.source as string);
  return (
    <NodeViewWrapper>
      <button type='button' className='raw-block' data-selected={selected} onClick={() => edit('raw', getPos)}>
        {label === '図' ? <ChartNoAxesColumn aria-hidden /> : <Blocks aria-hidden />}
        <span>{label}</span>
        <code>{detail}</code>
      </button>
    </NodeViewWrapper>
  );
};

const ImageView = ({ node, getPos, selected }: ReactNodeViewProps) => (
  <NodeViewWrapper as='span' className='image-node' data-selected={selected}>
    <img
      src={displayUrl(node.attrs.src as string)}
      alt={(node.attrs.alt as string | null) ?? ''}
      referrerPolicy='no-referrer'
      onClick={() =>
        edit('image', getPos)}
    />
  </NodeViewWrapper>
);

const CodeBlockView = ({ node, updateAttributes }: ReactNodeViewProps) => {
  const info = [node.attrs.language, node.attrs.meta].filter(Boolean).join(' ');
  return (
    <NodeViewWrapper className='code-block'>
      <input
        contentEditable={false}
        aria-label='言語'
        placeholder='言語（ts、bash、mermaid など）'
        autoCapitalize='off'
        autoCorrect='off'
        spellCheck={false}
        defaultValue={info}
        key={info}
        onBlur={(event) => {
          const [language, ...meta] = event.target.value.trim().split(/\s+/);
          const next = { language: language || null, meta: meta.join(' ') || null };
          if (next.language !== (node.attrs.language || null) || next.meta !== (node.attrs.meta || null)) {
            updateAttributes(next);
          }
        }}
      />
      <pre><NodeViewContent<'code'> as="code" /></pre>
    </NodeViewWrapper>
  );
};

export const editorExtensions = () =>
  createExtensions({
    rawBlock: RawBlock.extend({ addNodeView: () => ReactNodeViewRenderer(RawBlockView) }),
    image: ImageNode.extend({ addNodeView: () => ReactNodeViewRenderer(ImageView) }),
    codeBlock: CodeBlockNode.extend({ addNodeView: () => ReactNodeViewRenderer(CodeBlockView) }),
  });
