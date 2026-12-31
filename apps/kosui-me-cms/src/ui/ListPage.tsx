import { BookOpenText, ChevronDown, FileText, IdCard, type LucideIcon, PenLine } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { type ArticleSummary, type DraftSummary, type PullRequest, pushErrorOf } from '../../shared/api.ts';
import { type Collection, collectionOf, type Meta, readMeta, toJst } from '../../shared/content.ts';
import { api, messageOf } from '../api.ts';
import { editUrl, navigate, useUrl } from './router.ts';
import { Shore } from './Shore.tsx';

const COLLECTIONS: readonly Readonly<{ value: Collection; label: string; icon: LucideIcon }>[] = [
  { value: 'posts', label: '記事', icon: FileText },
  { value: 'reports', label: 'レポート', icon: BookOpenText },
  { value: 'resume', label: '経歴書', icon: IdCard },
];

const metaOf = (frontmatter: string): Meta => {
  try {
    return readMeta(frontmatter);
  } catch {
    return {};
  }
};

type Parts = Readonly<{ year: string; day: string; time: string }>;

/** 日本時間の年・月日・時刻 */
const datePartsOf = (value: string | undefined): Parts | null => {
  const date = new Date(value ?? '');
  if (Number.isNaN(date.getTime())) return null;
  const text = toJst(date);
  return { year: text.slice(0, 4), day: text.slice(5, 10).replace('-', '/'), time: text.slice(11, 16) };
};

const Go = (props: Readonly<{ href: string; className: string; children: ReactNode; label?: string }>) => (
  <a
    className={props.className}
    href={props.href}
    aria-label={props.label}
    onClick={(event) => {
      if (event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      navigate(props.href);
    }}
  >
    {props.children}
  </a>
);

const draftNote = (draft: DraftSummary): string => {
  const at = datePartsOf(draft.updatedAt);
  const state = draft.branch === null
    ? ''
    : draft.pushedRev === draft.rev
    ? '、push 済み'
    : pushErrorOf(draft) === null
    ? '、push 待ち'
    : '、push 失敗';
  return `${at ? `${at.day} ${at.time}` : ''}${state}`;
};

type Article = ArticleSummary & Readonly<{ meta: Meta }>;

/** 年ごとの目次。日付のない職務経歴書は、見出しを付けずに並べる */
const Index = (props: Readonly<{ articles: readonly Article[]; branch: string | null }>) => {
  const years = Map.groupBy(props.articles, ({ meta }) => datePartsOf(meta.date)?.year ?? '');
  return [...years].map(([year, articles]) => (
    <section key={year} className='year'>
      {year !== '' && <h2>{year}</h2>}
      <ul>
        {articles.map(({ path, meta }) => (
          <li key={path}>
            <Go className='entry' href={editUrl(path, props.branch)}>
              <time>{datePartsOf(meta.date)?.day}</time>
              <span>
                {meta.title || '無題'}
                {meta.private && <small>限定公開</small>}
                {meta.draft && <small>執筆中</small>}
              </span>
            </Go>
          </li>
        ))}
      </ul>
    </section>
  ));
};

export const ListPage = (props: Readonly<{ login: string; onLogout: () => void }>) => {
  const url = useUrl();
  const branch = url.searchParams.get('branch');
  const [collection, setCollection] = useState<Collection>('posts');
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<readonly DraftSummary[]>([]);
  const [pulls, setPulls] = useState<readonly PullRequest[]>([]);
  const [loaded, setLoaded] = useState<Readonly<{ branch: string | null; articles: readonly ArticleSummary[] }> | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const fail = (e: unknown) => active && setError(messageOf(e));
    api.drafts().then((d) => active && setDrafts(d), fail);
    api.pulls().then((p) => active && setPulls(p), fail);
    return () => void (active = false);
  }, [attempt]);
  useEffect(() => {
    let active = true;
    api.articles(branch).then(
      (articles) => active && setLoaded({ branch, articles }),
      (e) => active && setError(messageOf(e)),
    );
    return () => void (active = false);
  }, [branch, attempt]);

  const articles = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter((w) => w !== '');
    return (loaded?.articles ?? [])
      .map((article) => ({ ...article, meta: metaOf(article.frontmatter) }))
      .filter(({ path, meta }) => {
        const text = `${meta.title ?? ''} ${meta.description ?? ''} ${path}`.toLowerCase();
        return words.length > 0 ? words.every((w) => text.includes(w)) : collectionOf(path) === collection;
      })
      .sort((a, b) => new Date(b.meta.date ?? 0).getTime() - new Date(a.meta.date ?? 0).getTime());
  }, [loaded, collection, search]);
  const ready = loaded !== null && loaded.branch === branch;
  const changed = articles.filter((article) => article.changed);
  const others = articles.filter((article) => !article.changed);

  const [latest, ...olderDrafts] = drafts;
  const newUrl = `/new?${
    new URLSearchParams({ collection: collection === 'resume' ? 'posts' : collection, ...(branch ? { branch } : {}) })
      .toString()
  }`;

  return (
    <div className='home'>
      <Shore variant='home' />
      <header className='home-top'>
        <span>kosui.me</span>
        <button type='button' aria-label={`${props.login} をログアウト`} onClick={props.onLogout}>ログアウト</button>
      </header>

      <main className='home-main'>
        <section className='desk'>
          <p className='desk-label'>{latest ? '書きかけ' : '書きかけの記事はありません'}</p>
          <h1>
            {latest
              ? (
                <Go className='desk-title' href={`/drafts/${latest.id}`}>
                  {metaOf(latest.frontmatter).title || '無題'}
                </Go>
              )
              : <Go className='desk-title' href={newUrl}>新しく書く</Go>}
          </h1>
          {latest && <p className='desk-note'>{draftNote(latest)}</p>}
          {olderDrafts.length > 0 && (
            <ul className='desk-others'>
              {olderDrafts.map((draft) => (
                <li key={draft.id}>
                  <Go className='desk-other' href={`/drafts/${draft.id}`}>
                    <span>{metaOf(draft.frontmatter).title || '無題'}</span>
                    <small>{draftNote(draft)}</small>
                  </Go>
                </li>
              ))}
            </ul>
          )}
        </section>

        {error !== null && (
          <div className='notice' role='alert'>
            <p>{error}</p>
            <button
              type='button'
              onClick={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            >
              読み込み直す
            </button>
          </div>
        )}

        <div className='finder'>
          <label className='branch'>
            <span className='sr-only'>ブランチ</span>
            <select
              value={branch ?? ''}
              onChange={(event) => {
                const { value } = event.target;
                navigate(value === '' ? '/' : `/?${new URLSearchParams({ branch: value }).toString()}`);
              }}
            >
              <option value=''>公開中（main）</option>
              {branch !== null && !pulls.some((pull) => pull.branch === branch) && (
                <option value={branch}>{branch}</option>
              )}
              {pulls.map((pull) => <option key={pull.number} value={pull.branch}>#{pull.number} {pull.title}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </label>
          <input
            type='search'
            aria-label='検索'
            placeholder='題名と説明で探す'
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {!ready ? error === null && <p className='quiet-note'>読み込んでいます</p> : (
          <>
            {changed.length > 0 && (
              <div className='changed'>
                <p className='desk-label'>このブランチで変更した記事</p>
                <Index articles={changed} branch={branch} />
              </div>
            )}
            <Index articles={others} branch={branch} />
            {articles.length === 0 && <p className='quiet-note'>見つかりません</p>}
          </>
        )}
      </main>

      <nav className='floating' aria-label='種類'>
        <div className='floating-surface'>
          {COLLECTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type='button'
              aria-pressed={collection === value && search.trim() === ''}
              onClick={() => {
                setCollection(value);
                setSearch('');
              }}
            >
              <Icon aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <Go
          className='floating-surface floating-new'
          href={newUrl}
          label={collection === 'reports' ? 'レポートを書く' : '記事を書く'}
        >
          <PenLine aria-hidden />
        </Go>
      </nav>
    </div>
  );
};
