import { SITE_URL } from './url.ts';

/**
 * ビルド時に書き出す静的なページの共通の部品。
 * 地図の画面は JavaScript で描くので、検索エンジンと AI に読ませるページは別に HTML で作る。
 */

export const SITE_NAME = '障害者割引マップ';

/** 更新履歴のページ（src/seo/changelog.ts） */
export const CHANGELOG_PATH = '/changelog/';
/** プライバシーポリシー（src/seo/privacy.ts）とお問い合わせ（src/seo/contact.ts） */
export const PRIVACY_PATH = '/privacy/';
export const CONTACT_PATH = '/contact/';

export const escapeHtml = (s: string): string =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;');

/** Markdown の表やリストを壊す文字を逃がす */
export const escapeMarkdown = (s: string): string => s.replace(/([\\`*_[\]<>|])/g, '\\$1').replace(/\s+/g, ' ');

/** JSON-LD を <script> に埋めるとき、</script> で閉じられないようにする */
export const jsonLdScript = (data: unknown): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;

export const absolute = (path: string): string => new URL(path, SITE_URL).href;

export type Crumb = Readonly<{ name: string; path: string }>;

/** パンくずの構造化データ。サイトのトップから並べる */
export const breadcrumbJsonLd = (crumbs: readonly Crumb[]): unknown => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: SITE_NAME, path: '/' }, ...crumbs].map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: absolute(c.path),
  })),
});

const STYLE =
  `body{margin:0;font-family:"Noto Sans JP",system-ui,sans-serif;line-height:1.7;color:#1a1a1a;background:#fff}
main{max-width:48rem;margin:0 auto;padding:1.5rem 1rem 4rem}
a{color:#0017c1}
a:focus-visible{outline:4px solid #000;outline-offset:2px;background:#ffd43d}
h1{font-size:1.75rem;line-height:1.4}
h2{scroll-margin-top:9rem;margin-top:2.5rem;padding-bottom:.25rem;border-bottom:2px solid #0017c1}
h3{margin:0 0 .25rem;font-size:1.0625rem}
ul.rules{list-style:none;padding:0}
ul.rules>li{padding:1rem 0;border-bottom:1px solid #ccc}
ul.links{display:flex;flex-wrap:wrap;gap:.25rem 1rem;padding:0;list-style:none}
dl{display:grid;grid-template-columns:5em 1fr;gap:.125rem .5rem;margin:0}
dt{font-weight:700;color:#4d4d4d}
dd{margin:0;overflow-wrap:anywhere}
.lead{font-size:1.0625rem}
[hidden]{display:none!important}
.meta{margin:0;color:#4d4d4d;font-size:.9375rem}
#list-search{position:sticky;top:0;margin:1.5rem 0;padding:.75rem 0;background:#fff;border-bottom:1px solid #ccc}
#list-search label{display:block;font-weight:700}
#list-search input{box-sizing:border-box;width:100%;padding:.75rem 1rem;border:1px solid #626264;border-radius:8px;font:inherit}
#list-search input:focus-visible{outline:4px solid #000;outline-offset:2px;box-shadow:0 0 0 2px #ffd43d}
#list-search p{margin:.25rem 0 0}
.form label{display:block;font-weight:700}
.form input,.form select,.form textarea{box-sizing:border-box;width:100%;padding:.75rem 1rem;border:1px solid #626264;border-radius:8px;background:#fff;font:inherit}
.form :is(input,select,textarea,button):focus-visible{outline:4px solid #000;outline-offset:2px;box-shadow:0 0 0 2px #ffd43d}
.form button{border:0;font:inherit;font-weight:700;cursor:pointer}
.form button:disabled{background:#767676}
.trap{position:absolute;left:-9999px}
.summary{padding:1rem;border-radius:8px;background:#f1f1f4}
.cta{display:inline-block;margin:.5rem 0;padding:.75rem 1rem;border-radius:8px;background:#0017c1;color:#fff;font-weight:700}`;

export type PageInput = Readonly<{
  /** パス（/ で始まり / で終わる） */
  path: string;
  title: string;
  description: string;
  /** @graph に入れる構造化データ */
  jsonLd: readonly unknown[];
  /** <main> の中身 */
  main: string;
  /** 同じ内容の Markdown のパス */
  markdownPath?: string;
}>;

/** 静的なページの HTML */
export const pageHtml = ({ path, title, description, jsonLd, main, markdownPath }: PageInput): string => {
  const url = absolute(path);
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}" />
<meta name="theme-color" content="#0017c1" />
<link rel="canonical" href="${url}" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${
    markdownPath === undefined
      ? ''
      : `<link rel="alternate" type="text/markdown" href="${markdownPath}" title="同じ内容の Markdown" />\n`
  }<meta property="og:type" content="website" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${absolute('/og.png')}" />
<meta property="og:locale" content="ja_JP" />
<meta name="twitter:card" content="summary_large_image" />
${jsonLdScript({ '@context': 'https://schema.org', '@graph': jsonLd })}
<style>
${STYLE}
</style>
</head>
<body>
<main>
${main}
</main>
</body>
</html>
`;
};

/** パンくずの HTML */
export const breadcrumbHtml = (crumbs: readonly Crumb[]): string =>
  `<nav aria-label="パンくず">${
    [{ name: SITE_NAME, path: '/' }, ...crumbs]
      .map((c, i, all) => (i === all.length - 1 ? escapeHtml(c.name) : `<a href="${c.path}">${escapeHtml(c.name)}</a>`))
      .join(' › ')
  }</nav>`;

/**
 * AI・開発者向けの入口。<head> の link や構造化データは、本文だけを取り出す AI には見えないので、本文にも普通のリンクで置く
 */
export const AI_LINKS_HTML =
  `<p>AI・開発者向けに、<a href="/llms.txt">llms.txt</a>、<a href="/openapi.json">OpenAPI</a>、<a href="/api/v1/places?format=markdown">施設検索 API</a>、MCP サーバー（<code>${SITE_URL}/mcp</code>）を公開しています。</p>`;

/** どのページの下にも置く、サイトについてのページへのリンク */
export const SITE_LINKS_HTML =
  `<ul class="links"><li><a href="${CHANGELOG_PATH}">更新履歴</a></li><li><a href="${CONTACT_PATH}">お問い合わせ</a></li><li><a href="${PRIVACY_PATH}">プライバシーポリシー</a></li></ul>`;

export const FOOTER_HTML =
  `<footer>${SITE_LINKS_HTML}${AI_LINKS_HTML}<p>料金や制度は変わることがあります。お出かけ前に公式ページで確かめてください。地図データ © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>、店舗データ © <a href="https://docs.overturemaps.org/attribution/">Overture Maps Foundation</a></p></footer>`;
