import { lazy, Suspense, useCallback, useEffect, useState } from 'react';

import type { Session } from '../../shared/api.ts';
import { api, messageOf } from '../api.ts';
import { ListPage } from './ListPage.tsx';
import { navigate, useUrl } from './router.ts';
import { Shore } from './Shore.tsx';

// エディタは大きいので、一覧を先に表示できるよう分けて読み込む
const loadEditor = () => import('./EditorPage.tsx');
const EditorPage = lazy(async () => ({ default: (await loadEditor()).EditorPage }));

const Entrance = (props: Readonly<{ children: React.ReactNode }>) => (
  <main className="entrance">
    <Shore variant="home" />
    <div className="entrance-copy">{props.children}</div>
  </main>
);

export const App = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = useUrl();

  const load = useCallback(() => {
    api.session().then((next) => {
      setSession(next);
      setError(null);
    }, (e) => setError(messageOf(e)));
  }, []);
  useEffect(load, [load]);
  // 記事を開いたときに待たせないよう、一覧を見ている間に読み込んでおく
  useEffect(() => void loadEditor().catch(() => {}), []);
  // 編集中に画面を消すと書きかけが失われるので、期限切れは各画面のエラー表示で伝え、一覧でだけログインへ戻す
  useEffect(() => {
    const onUnauthorized = () => {
      if (window.location.pathname === '/') load();
    };
    window.addEventListener('cms:unauthorized', onUnauthorized);
    return () => window.removeEventListener('cms:unauthorized', onUnauthorized);
  }, [load]);

  if (error !== null) {
    return (
      <Entrance>
        <h1>開けませんでした</h1>
        <p>{error}</p>
        <button type="button" className="primary" onClick={load}>もう一度開く</button>
      </Entrance>
    );
  }
  if (session === null) return <p className="quiet-note">読み込んでいます</p>;
  if (session.login === null) {
    return (
      <Entrance>
        <h1>kosui.me</h1>
        {session.configured
          ? (
            <>
              <p>記事を書いて、kosui.me に公開します。</p>
              <a className="primary" href="/auth/login">GitHub でログイン</a>
            </>
          )
          : (
            <>
              <p>まだ GitHub とつながっていません。</p>
              <a className="primary" href="/setup">設定を始める</a>
            </>
          )}
      </Entrance>
    );
  }

  const logout = async () => {
    await api.logout().catch(() => {});
    navigate('/');
    load();
  };
  // 下書きができて URL が変わっても、同じ編集画面を使い続ける
  return (
    <Suspense fallback={<p className="quiet-note">読み込んでいます</p>}>
      {url.pathname === '/' ? <ListPage login={session.login} onLogout={logout} /> : <EditorPage />}
    </Suspense>
  );
};
