/**
 * AI のエージェントには、HTML より Markdown を返したほうが読みやすく、トークンも少なくて済む。
 * Accept で Markdown を HTML より好むと言ってきたら、静的なページの Markdown 版（index.md）を返す
 */

const qualities = (accept: string): Map<string, number> => {
  const map = new Map<string, number>();
  for (const part of accept.split(',')) {
    const [type, ...params] = part.trim().toLowerCase().split(';');
    if (type === undefined || type === '') continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    const value = q === undefined ? 1 : Number(q.slice(2));
    map.set(type, Number.isFinite(value) ? value : 0);
  }
  return map;
};

/** Markdown を HTML より好むか。どちらも同じなら HTML（ブラウザのように何でも受けるときは HTML にする） */
export const prefersMarkdown = (accept: string | null): boolean => {
  if (accept === null) return false;
  const q = qualities(accept);
  const markdown = Math.max(q.get('text/markdown') ?? 0, q.get('text/x-markdown') ?? 0);
  const html = Math.max(q.get('text/html') ?? 0, q.get('application/xhtml+xml') ?? 0);
  return markdown > 0 && markdown > html;
};

/** そのパスの Markdown 版。無ければ undefined */
export const markdownPathFor = (pathname: string): string | undefined => {
  if (pathname === '/' || pathname === '/ai/') return '/llms.txt';
  if (pathname === '/discounts/') return '/llms-full.txt';
  if (/^\/(?:prefectures|categories)\/[a-z-]+\/$/.test(pathname)) return `${pathname}index.md`;
  return undefined;
};
