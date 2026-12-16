/**
 * サイトマップに載せないページのパス。サイトマップには、検索結果に出したいページだけを載せる。
 *
 * - /posts: トップページと同じ記事を並べる一覧。noindex, follow にして、記事への入口はトップページとテーマページにまとめる
 * - /tags, /tags/*: 旧タグページ。トップページとテーマページへリダイレクトする
 * - /privacy, /rirekisho: noindex のページ
 * - /resume: robots.txt でクロールを禁止しているページ
 */
const EXCLUDED_PATHS: ReadonlySet<string> = new Set(['/posts', '/tags', '/privacy', '/rirekisho', '/resume']);

const EXCLUDED_PREFIXES: readonly string[] = ['/tags/', '/reports'];

type Options = Readonly<{
  /** 限定公開・下書きの記事のパス */
  noindexPostPaths: ReadonlySet<string>;
}>;

/**
 * サイトマップに載せるページかどうか。page はサイトマップのインテグレーションが渡す絶対 URL。
 */
export const isSitemapPage = (page: string, { noindexPostPaths }: Options): boolean => {
  const pathname = decodeURI(new URL(page).pathname).replace(/\/$/, '') || '/';
  if (pathname.endsWith('.md')) return false;
  if (EXCLUDED_PATHS.has(pathname)) return false;
  if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return false;
  return !noindexPostPaths.has(pathname);
};
