import { useEffect, useState } from 'react';

import {
  type Collection,
  collectionOf,
  CollectionSchema,
  slugFor,
  toJst,
  updateFrontmatter,
} from '../../shared/content.ts';
import { api, messageOf } from '../api.ts';
import { ArticleEditor } from './ArticleEditor.tsx';
import { navigate } from './router.ts';
import { Shore } from './Shore.tsx';
import type { Start } from './useDraft.ts';

const newSource = (collection: Collection): string => {
  const date = toJst(new Date());
  // これまでの記事と同じく、URL の末尾は時刻を初期値にする
  const slug = slugFor(collection, date, date.slice(11, 19).replaceAll(':', ''));
  return `---\n${updateFrontmatter('', { title: '', date, slug, description: '' })}---\n\n`;
};

const load = async (url: URL): Promise<Start> => {
  const draftId = /^\/drafts\/([\w-]+)$/.exec(url.pathname)?.[1];
  if (draftId !== undefined) return { kind: 'draft', draft: await api.draft(draftId) };
  const branch = url.searchParams.get('branch');
  if (url.pathname === '/new') {
    const collection = CollectionSchema.catch('posts').parse(url.searchParams.get('collection'));
    return { kind: 'new', collection, branch, source: newSource(collection) };
  }
  const path = url.searchParams.get('path') ?? '';
  const collection = collectionOf(path);
  if (url.pathname !== '/edit' || collection === undefined) throw new Error('ページが見つかりません');
  const result = await api.article(path, branch);
  return 'draft' in result
    ? { kind: 'draft', draft: result.draft }
    : { kind: 'article', collection, path, branch, sha: result.opened.sha, source: result.opened.source };
};

export const EditorPage = () => {
  const [start, setStart] = useState<Start | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load(new URL(window.location.href)).then(
      (next) => active && setStart(next),
      (e) => active && setError(messageOf(e)),
    );
    return () => void (active = false);
  }, [attempt]);

  if (error !== null) {
    return (
      <main className='entrance'>
        <Shore variant='home' />
        <div className='entrance-copy'>
          <h1>開けませんでした</h1>
          <p>{error}</p>
          <button type='button' className='primary' onClick={() => navigate('/')}>一覧に戻る</button>
        </div>
      </main>
    );
  }
  if (start === null) return <p className='quiet-note'>読み込んでいます</p>;
  return (
    <ArticleEditor
      key={attempt}
      start={start}
      onReload={() => {
        setStart(null);
        setAttempt((n) => n + 1);
      }}
    />
  );
};
