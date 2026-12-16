export type RelatedCandidate = Readonly<{
  slug: string;
  date: string;
  themes?: readonly string[];
  private?: boolean;
  draft?: boolean;
}>;

type Options = Readonly<{
  currentSlug: string;
  themes: readonly string[];
  /** frontmatter の related に書いた、著者が選んだ関連記事の slug。書いた順に先頭へ並べる */
  curated?: readonly string[];
  maxCount: number;
}>;

const isListed = (post: RelatedCandidate): boolean => post.private !== true && post.draft !== true;

/**
 * 記事の末尾に並べる関連記事を選ぶ。
 * 著者が選んだ記事を先に並べ、残りの枠はテーマの重なりが多い順、同じ重なりなら新しい順で埋める。
 * 限定公開と下書きの記事は、検索エンジンに渡さないので並べない。
 */
export const selectRelatedPosts = <T extends RelatedCandidate>(
  posts: readonly T[],
  { currentSlug, themes, curated = [], maxCount }: Options,
): T[] => {
  const listed = posts.filter((post) => isListed(post) && post.slug !== currentSlug);
  const bySlug = new Map(listed.map((post) => [post.slug, post]));

  const picked = [...new Set(curated)].flatMap((slug) => {
    const post = bySlug.get(slug);
    return post ? [post] : [];
  });
  const pickedSlugs = new Set(picked.map((post) => post.slug));

  const byTheme = listed
    .filter((post) => !pickedSlugs.has(post.slug))
    .map((post) => ({ post, overlap: (post.themes ?? []).filter((t) => themes.includes(t)).length }))
    .filter(({ overlap }) => overlap > 0)
    .sort((a, b) =>
      b.overlap !== a.overlap
        ? b.overlap - a.overlap
        : new Date(b.post.date).getTime() - new Date(a.post.date).getTime()
    )
    .map(({ post }) => post);

  return [...picked, ...byTheme].slice(0, maxCount);
};
