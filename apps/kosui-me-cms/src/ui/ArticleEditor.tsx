import type { Editor, JSONContent } from '@tiptap/core';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import { ChevronLeft, CodeXml, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { type Draft, pushErrorOf } from '../../shared/api.ts';
import {
  joinSource,
  type Meta,
  readMeta,
  sitePath,
  splitSource,
  toJst,
  updateFrontmatter,
} from '../../shared/content.ts';
import { api, messageOf } from '../api.ts';
import { prepareImage } from '../image.ts';
import { openBody, type Original, saveBody } from '../markdown/document.ts';
import { EditSheet, type EditSheetTarget } from './EditSheet.tsx';
import { MetaSheet } from './MetaSheet.tsx';
import { editorExtensions, onEditNode } from './nodes.tsx';
import { PublishSheet } from './PublishSheet.tsx';
import { navigate } from './router.ts';
import { Shore } from './Shore.tsx';
import { Toolbar } from './Toolbar.tsx';
import { clearBackup, readBackup, type SaveState, sourceOf, type Start, useDraft } from './useDraft.ts';

type Mode =
  | Readonly<{ kind: 'rich'; doc: JSONContent; original: Original; key: number }>
  | Readonly<{ kind: 'source'; error: string | null }>;

const toMode = (body: string, key: number): Mode => {
  try {
    return { kind: 'rich', ...openBody(body), key };
  } catch (error) {
    return { kind: 'source', error: `本文に読み取れない箇所があります: ${messageOf(error)}` };
  }
};

/** Markdown を貼り付けたら、書式として取り込む。ただの文章なら通常の貼り付けに任せる */
const markdownContent = (text: string): JSONContent[] | null => {
  try {
    const content = openBody(text).doc.content ?? [];
    const plain = content.every((block) =>
      block.type === 'paragraph' && (block.content ?? []).every((node) => node.type === 'text' && !node.marks?.length)
    );
    return plain ? null : content;
  } catch {
    return null;
  }
};

const SAVE_LABEL: Readonly<Record<SaveState['kind'], string>> = {
  saved: '保存済み',
  dirty: '編集中',
  saving: '保存しています',
  error: '保存できません',
};

const statusOf = (state: SaveState, draft: Draft | null): string => {
  if (state.kind !== 'saved') return SAVE_LABEL[state.kind];
  if (draft === null) return '';
  if (draft.branch === null) return SAVE_LABEL.saved;
  if (draft.pushedRev === draft.rev) return 'push 済み';
  return pushErrorOf(draft) === null ? '保存済み・push 待ち' : '保存済み・push 失敗';
};

const RichEditor = (
  props: Readonly<{
    doc: JSONContent;
    onReady: (editor: Editor) => void;
    onChange: () => void;
    onError: (message: string) => void;
  }>,
) => {
  const { onError } = props;
  const [target, setTarget] = useState<EditSheetTarget | null>(null);
  const [uploading, setUploading] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const insertImages = useCallback(async (editor: Editor, files: readonly File[]) => {
    for (const file of files) {
      setUploading((n) => n + 1);
      try {
        const { path } = await api.uploadImage(await prepareImage(file));
        const image = { type: 'image', attrs: { src: path, alt: '' } };
        // 画像だけの段落にして、続きをすぐ書けるよう次の段落も置く。箇条書きや表の中では、その場に入れる
        const topLevel = editor.state.selection.$from.depth === 1;
        editor.chain().focus()
          .insertContent(topLevel ? [{ type: 'paragraph', content: [image] }, { type: 'paragraph' }] : image).run();
      } catch (error) {
        onError(messageOf(error));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }, [onError]);

  const editor: Editor = useEditor({
    extensions: [...editorExtensions(), Placeholder.configure({ placeholder: '本文を書く' })],
    content: props.doc,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    onUpdate: props.onChange,
    editorProps: {
      attributes: { class: 'article', 'aria-label': '本文' },
      handlePaste: (view, event): boolean => {
        const images = [...event.clipboardData?.files ?? []].filter((file) => file.type.startsWith('image/'));
        if (images.length > 0) {
          void insertImages(editor, images);
          return true;
        }
        const inCode = view.state.selection.$from.parent.type.spec.code === true;
        if (inCode || event.clipboardData?.types.includes('text/html')) return false;
        const content = markdownContent(event.clipboardData?.getData('text/plain') ?? '');
        return content !== null && editor.commands.insertContent(content);
      },
      handleDrop: (_view, event) => {
        const images = [...event.dataTransfer?.files ?? []].filter((file) => file.type.startsWith('image/'));
        if (images.length === 0) return false;
        event.preventDefault();
        void insertImages(editor, images);
        return true;
      },
    },
  });

  const { onReady } = props;
  useEffect(() => onReady(editor), [editor, onReady]);
  useEffect(() => onEditNode(setTarget), []);

  return (
    <>
      <EditorContent editor={editor} />
      {uploading > 0 && <p className='toast' role='status'>画像を追加しています</p>}
      <Toolbar
        editor={editor}
        onLink={() => setTarget({ kind: 'link' })}
        onImage={() => fileInput.current?.click()}
        onFigure={() => setTarget({ kind: 'insert' })}
      />
      <input
        ref={fileInput}
        type='file'
        accept='image/*'
        multiple
        hidden
        onChange={(event) => {
          const files = [...event.target.files ?? []];
          event.target.value = '';
          void insertImages(editor, files);
        }}
      />
      {target !== null && <EditSheet editor={editor} target={target} onClose={() => setTarget(null)} />}
    </>
  );
};

export const ArticleEditor = (props: Readonly<{ start: Start; onReload: () => void }>) => {
  const { start } = props;
  const collection = start.kind === 'draft' ? start.draft.collection : start.collection;
  const { state, draft, saver, discard } = useDraft(start);
  const initial = useMemo(() => splitSource(sourceOf(start)), [start]);
  const [frontmatter, setFrontmatter] = useState(initial.frontmatter);
  const [body, setBody] = useState(initial.body);
  const [mode, setMode] = useState<Mode>(() => toMode(initial.body, 0));
  const [sheet, setSheet] = useState<'meta' | 'publish' | null>(null);
  const [backup, setBackup] = useState(() => readBackup(start));
  const [error, setError] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const frontmatterRef = useRef(initial.frontmatter);

  const meta = useMemo((): Meta => {
    try {
      return readMeta(frontmatter);
    } catch {
      return {};
    }
  }, [frontmatter]);

  const pushError = draft === null ? null : pushErrorOf(draft);
  const date = new Date(meta.date ?? '');
  const publishedOn = Number.isNaN(date.getTime()) ? '' : toJst(date).slice(0, 10).replaceAll('-', '/');

  const currentBody = useCallback(
    (): string =>
      mode.kind === 'rich' && editorRef.current ? saveBody(editorRef.current.getJSON(), mode.original) : body,
    [mode, body],
  );
  const changed = useCallback(
    () => saver.change(() => joinSource({ frontmatter: frontmatterRef.current, body: currentBody() })),
    [saver, currentBody],
  );
  const setMeta = useCallback((changes: { readonly [K in keyof Meta]?: Meta[K] | undefined }) => {
    frontmatterRef.current = updateFrontmatter(frontmatterRef.current, changes);
    setFrontmatter(frontmatterRef.current);
    changed();
  }, [changed]);

  // 下書きができたら、読み込み直しても続きを開けるように URL を変える
  const draftId = draft?.id;
  useEffect(() => {
    if (draftId !== undefined && window.location.pathname !== `/drafts/${draftId}`) {
      navigate(`/drafts/${draftId}`, { replace: true });
    }
  }, [draftId]);

  // iOS では、キーボードが画面に重なる。その高さの分だけ書式のボタンを上げる
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const update = () => {
      const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      document.documentElement.style.setProperty('--keyboard', `${Math.round(covered)}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  // 読み進めたら、上のボタンが本文と重ならないように地の色を敷く
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const toggleSource = () => {
    setError(null);
    const latest = currentBody();
    if (mode.kind === 'rich') {
      setBody(latest);
      setMode({ kind: 'source', error: null });
    } else setMode(toMode(latest, Date.now()));
  };

  const restore = (source: string) => {
    const parts = splitSource(source);
    frontmatterRef.current = parts.frontmatter;
    editorRef.current = null;
    setFrontmatter(parts.frontmatter);
    setBody(parts.body);
    setMode(toMode(parts.body, Date.now()));
    setBackup(null);
    saver.change(() => source);
  };

  const leave = async () => {
    try {
      await saver.flush();
      navigate('/');
    } catch {
      if (window.confirm('保存できていない変更は、この端末にだけ残っています。一覧に戻りますか？')) navigate('/');
    }
  };

  return (
    <div className='editor-page'>
      <Shore variant='article' />
      <header className='editor-top' data-scrolled={scrolled}>
        <button type='button' className='icon-button' aria-label='一覧に戻る' onClick={() => void leave()}>
          <ChevronLeft />
        </button>
        <span className='save-state' data-kind={state.kind} role='status'>
          {statusOf(state, draft)}
        </span>
        <button
          type='button'
          className='icon-button'
          aria-label='ソースを編集'
          aria-pressed={mode.kind === 'source'}
          onClick={toggleSource}
        >
          <CodeXml />
        </button>
        <button type='button' className='icon-button' aria-label='記事の設定' onClick={() => setSheet('meta')}>
          <SlidersHorizontal />
        </button>
        <button type='button' className='publish' onClick={() => setSheet('publish')}>公開</button>
      </header>

      <main className='column'>
        {backup !== null && (
          <div className='notice'>
            <p>前回、サーバーに保存できなかった変更がこの端末に残っています。</p>
            <button type='button' onClick={() => restore(backup)}>変更を戻す</button>
            <button
              type='button'
              onClick={() => {
                clearBackup(start);
                setBackup(null);
              }}
            >
              捨てる
            </button>
          </div>
        )}
        {state.kind === 'error' && (
          <div className='notice' role='alert'>
            <p>{state.message}</p>
            {state.stale
              ? (
                <button
                  type='button'
                  onClick={() =>
                    window.confirm('この画面での変更を捨てて、最新の下書きを開きますか？')
                    && (saver.stop(), clearBackup(start), props.onReload())}
                >
                  最新の下書きを開く
                </button>
              )
              : <button type='button' onClick={() => void saver.flush().catch(() => {})}>もう一度保存する</button>}
          </div>
        )}
        {pushError !== null && pushError.code !== 'invalid' && state.kind === 'saved' && (
          <div className='notice' role='alert'>
            <p>自動で push できませんでした。{pushError.message}</p>
            <button
              type='button'
              onClick={() =>
                setSheet('publish')}
            >
              push の状態を開く
            </button>
          </div>
        )}
        {error !== null && (
          <div className='notice' role='alert'>
            <p>{error}</p>
            <button type='button' onClick={() => setError(null)}>閉じる</button>
          </div>
        )}
        <button type='button' className='byline' onClick={() => setSheet('meta')}>
          {publishedOn !== '' && <time>{publishedOn}</time>}
          <span>{sitePath(collection, meta.slug ?? '')}</span>
        </button>
        <textarea
          className='title'
          aria-label='タイトル'
          placeholder='タイトル'
          rows={1}
          value={meta.title ?? ''}
          onChange={(event) => setMeta({ title: event.target.value.replaceAll('\n', '') })}
        />
        <div className='paper'>
          {mode.kind === 'rich'
            ? (
              <RichEditor
                key={mode.key}
                doc={mode.doc}
                onReady={(editor) => void (editorRef.current = editor)}
                onChange={changed}
                onError={setError}
              />
            )
            : (
              <>
                {mode.error !== null && (
                  <div className='notice' role='alert'>
                    <p>{mode.error}</p>
                  </div>
                )}
                <textarea
                  className='source'
                  aria-label='本文のソース'
                  spellCheck={false}
                  autoCapitalize='off'
                  value={body}
                  onChange={(event) => {
                    const next = event.target.value;
                    setBody(next);
                    saver.change(() => joinSource({ frontmatter: frontmatterRef.current, body: next }));
                  }}
                />
              </>
            )}
        </div>
      </main>

      {sheet === 'meta' && (
        <MetaSheet
          collection={collection}
          meta={meta}
          isNew={draft === null ? start.kind === 'new' : draft.created || draft.path === null}
          onChange={setMeta}
          onClose={() => setSheet(null)}
          onDiscard={draft === null ? undefined : async () => {
            await discard();
            navigate('/');
          }}
        />
      )}
      {sheet === 'publish' && (
        <PublishSheet
          collection={collection}
          start={start}
          meta={meta}
          draft={draft}
          saver={saver}
          onMeta={setMeta}
          onEditMeta={() => setSheet('meta')}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
};
