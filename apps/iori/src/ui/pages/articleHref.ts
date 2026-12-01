export const articleHref = (
  article: Readonly<{ articleId: string; authorUsername?: string }>,
  pageAuthorUsername: string | null,
): string => {
  const username = article.authorUsername ?? pageAuthorUsername;
  return username
    ? `/users/${encodeURIComponent(username)}/articles/${article.articleId}`
    : `/articles/${article.articleId}`;
};
