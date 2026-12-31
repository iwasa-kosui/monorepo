import type { Editor } from '@tiptap/core';
import { useState } from 'react';

import { messageOf } from '../api.ts';
import { displayUrl } from '../image.ts';
import { openBody } from '../markdown/document.ts';
import type { EditTarget } from './nodes.tsx';
import { Sheet } from './Sheet.tsx';

export type EditSheetTarget = EditTarget | Readonly<{ kind: 'link' | 'insert' }>;
type Props = Readonly<{ editor: Editor; onClose: () => void }>;

const LinkSheet = ({ editor, onClose }: Props) => {
  const current = (editor.getAttributes('link').href as string | undefined) ?? '';
  const [href, setHref] = useState(current);
  const apply = () => {
    const url = href.trim();
    const target = /^(?:https?:\/\/|\/|#|mailto:)/.test(url) ? url : `https://${url}`;
    const chain = editor.chain().focus();
    if (url === '') chain.extendMarkRange('link').unsetLink().run();
    else if (editor.state.selection.empty && current === '') {
      chain.insertContent({ type: 'text', text: target, marks: [{ type: 'link', attrs: { href: target } }] }).run();
    } else chain.extendMarkRange('link').setLink({ href: target }).run();
    onClose();
  };
  return (
    <Sheet title='リンク' onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <label className='field'>
          URL
          <input
            type='text'
            inputMode='url'
            autoCapitalize='off'
            autoCorrect='off'
            placeholder='https://'
            value={href}
            onChange={(event) => setHref(event.target.value)}
          />
        </label>
        <button type='submit' className='primary'>
          {current !== '' && href.trim() === '' ? 'リンクを外す' : 'リンクを付ける'}
        </button>
      </form>
    </Sheet>
  );
};

const ImageSheet = ({ editor, onClose, pos }: Props & Readonly<{ pos: number }>) => {
  const node = editor.state.doc.nodeAt(pos);
  const [alt, setAlt] = useState((node?.attrs.alt as string | null) ?? '');
  if (node?.type.name !== 'image') return null;
  return (
    <Sheet title='画像' onClose={onClose}>
      <img className='sheet-image' src={displayUrl(node.attrs.src as string)} alt='' referrerPolicy='no-referrer' />
      <label className='field'>
        代替テキスト
        <input
          type='text'
          placeholder='画像が見えない人に伝える内容'
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
        />
      </label>
      <button
        type='button'
        className='primary'
        onClick={() => {
          editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, alt }));
          onClose();
        }}
      >
        代替テキストを保存
      </button>
      <button
        type='button'
        className='quiet'
        onClick={() => {
          editor.commands.deleteRange({ from: pos, to: pos + node.nodeSize });
          onClose();
        }}
      >
        画像を外す
      </button>
    </Sheet>
  );
};

const RawSheet = ({ editor, onClose, pos }: Props & Readonly<{ pos: number | null }>) => {
  const node = pos === null ? null : editor.state.doc.nodeAt(pos);
  const [source, setSource] = useState(
    node?.type.name === 'rawBlock' ? node.attrs.source as string : '<Figure name="" />',
  );
  const [error, setError] = useState<string | null>(null);
  const apply = () => {
    try {
      const { content = [] } = openBody(source.trim()).doc;
      if (pos === null) editor.chain().focus().insertContent(content).run();
      else editor.chain().insertContentAt({ from: pos, to: pos + (node?.nodeSize ?? 0) }, content).run();
      onClose();
    } catch (e) {
      setError(`MDX として読めません: ${messageOf(e)}`);
    }
  };
  return (
    <Sheet title={pos === null ? '図・コンポーネントを追加' : '図・コンポーネント'} onClose={onClose}>
      <label className='field'>
        MDX
        <textarea
          className='code-input'
          rows={5}
          spellCheck={false}
          autoCapitalize='off'
          autoCorrect='off'
          value={source}
          onChange={(event) => setSource(event.target.value)}
        />
      </label>
      <p className='hint'>図は name に、src/figures/ のファイル名を拡張子なしで書きます。</p>
      {error !== null && <p className='field-error' role='alert'>{error}</p>}
      <button type='button' className='primary' onClick={apply}>{pos === null ? '追加する' : '変更する'}</button>
      {pos !== null && node && (
        <button
          type='button'
          className='quiet'
          onClick={() => {
            editor.commands.deleteRange({ from: pos, to: pos + node.nodeSize });
            onClose();
          }}
        >
          本文から外す
        </button>
      )}
    </Sheet>
  );
};

export const EditSheet = (props: Props & Readonly<{ target: EditSheetTarget }>) => {
  const { target, ...rest } = props;
  switch (target.kind) {
    case 'link':
      return <LinkSheet {...rest} />;
    case 'image':
      return <ImageSheet {...rest} pos={target.pos} />;
    case 'raw':
      return <RawSheet {...rest} pos={target.pos} />;
    case 'insert':
      return <RawSheet {...rest} pos={null} />;
  }
};
