import { API_PATHS } from '../api/paths.ts';
import {
  absolute,
  AI_PATH,
  breadcrumbHtml,
  breadcrumbJsonLd,
  escapeHtml,
  FOOTER_HTML,
  pageHtml,
  SITE_NAME,
} from './layout.ts';

/** このページを最後に書き換えた日（sitemap に載せる） */
export const AI_UPDATED_AT = '2027-01-01';

const EXAMPLES = [
  '上野で、本人が無料になる美術館を教えて',
  '東京駅から 3km 以内で、介助者も無料になる施設を探して',
  '北海道で、ミライロIDが使える動物園はある？',
] as const;

const TOOLS = [
  ['search_places', '地名・施設名・種類・位置・条件から施設を探す'],
  ['get_place', '施設 1 件の料金・条件・出典・連絡先を見る'],
  ['list_filters', '絞り込みに使えるジャンル・種類・条件と件数を見る'],
] as const;

/** Muse Code の設定の例。項目の名前は https://dev.meta.ai/docs/muse-code/extending に合わせる */
const museCodeConfig = (mcp: string): string =>
  JSON.stringify(
    { mcp_servers: { 'disability-discount-map': { transport: 'streamable_http', url: mcp, mode: 'optional' } } },
    null,
    2,
  );

/** AI から使う方法のページ（/ai/）。MCP サーバーのつなぎ方と API の入口を、人が読む形で案内する */
export const aiHtml = (): string => {
  const url = absolute(AI_PATH);
  const mcp = absolute(API_PATHS.mcp);
  const title = `AIから使う（MCP・API） | ${SITE_NAME}`;
  const description =
    `Claude・ChatGPT・Muse などの AI アシスタントに${SITE_NAME}をつなぎ、障害者手帳で割引・無料になる施設を会話で探す方法です。無料で、登録は要りません。`;
  const crumbs = [{ name: 'AIから使う', path: AI_PATH }];
  return pageHtml({
    path: AI_PATH,
    title,
    description,
    markdownPath: '/llms.txt',
    jsonLd: [
      {
        '@type': 'WebPage',
        '@id': url,
        url,
        name: title,
        description,
        inLanguage: 'ja',
        dateModified: AI_UPDATED_AT,
        isPartOf: { '@id': `${absolute('/')}#website` },
      },
      breadcrumbJsonLd(crumbs),
    ],
    main: `${breadcrumbHtml(crumbs)}
<h1>AIから使う（MCP・API）</h1>
<p class="lead">${escapeHtml(description)}</p>
<h2 id="mcp">MCP サーバーをつなぐ</h2>
<p>MCP は、AI アシスタントに外部のサービスをつなぐための共通の方式です。リモートの MCP サーバーに対応したアプリに、次の URL を登録してください。</p>
<p class="summary"><code>${mcp}</code></p>
<p>通信の方式は Streamable HTTP です。認証は「なし」を選びます。</p>
<h3>Claude（Web・デスクトップ）</h3>
<ol><li>設定の「コネクタ」を開く</li><li>「カスタムコネクタを追加」を選ぶ</li><li>名前に「${SITE_NAME}」、URL に上の URL を入れて追加する</li></ol>
<h3>Claude Code</h3>
<p><code>claude mcp add --transport http disability-discount-map ${mcp}</code></p>
<h3>ChatGPT</h3>
<ol><li>「プラグイン（Plugins）」のページを開き、「＋」から「カスタム MCP サーバーを追加（Add custom MCP server）」を選ぶ</li><li>名前に「${SITE_NAME}」、URL に上の URL を入れる</li><li>認証（Authentication）で「認証なし（No authentication）」を選ぶ</li><li>注意書きを確認して追加する</li></ol>
<p>項目が見つからないときは、設定で開発者モードを有効にする必要がある場合があります。使えるプランや、会社・学校のアカウントでの制限は、<a href="https://developers.openai.com/api/docs/guides/developer-mode">OpenAI の案内（英語）</a>を確認してください。</p>
<h3>Codex</h3>
<p><code>codex mcp add disability-discount-map --url ${mcp}</code></p>
<h3>Muse（Meta）</h3>
<p>Muse では、チャットで頼んでカスタムコネクタを作ります。次の文を送り、Muse の案内に従ってください。</p>
<p class="summary">次の MCP サーバーにつなぐカスタムコネクタを作ってください。認証は不要です。名前は「${SITE_NAME}」にしてください。<br /><code>${mcp}</code></p>
<p>うまくつながらないときは、MCP の代わりに API の定義（<code>${
      absolute(API_PATHS.openapi)
    }</code>）を渡して、同じように頼んでください。カスタムコネクタは Meta の審査を受けていません。詳しくは <a href="https://www.meta.com/help/artificial-intelligence/1687253048996149/">Meta のヘルプ（英語）</a>を確認してください。</p>
<h3>Muse Code</h3>
<p>設定ファイル（<code>~/.config/muse/settings.json</code>）に次の内容を足し、Muse Code を起動し直します。<code>/mcp</code> で接続を確認できます。</p>
<pre class="summary"><code>${escapeHtml(museCodeConfig(mcp))}</code></pre>
<p>設定の書き方は版によって変わることがあります。<a href="https://dev.meta.ai/docs/muse-code/extending">Muse Code の公式ドキュメント（英語）</a>も確認してください。</p>
<h3>そのほかのアプリ</h3>
<p>MCP サーバーやカスタムコネクタを追加する設定に、上の URL を入れます。対応しているかと手順は、各アプリの案内を確認してください。</p>
<h2 id="examples">質問の例</h2>
<ul>${EXAMPLES.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>
<p>AI の回答には誤りが含まれることがあります。お出かけ前に、回答に示された公式ページで料金と条件を確認してください。</p>
<h2 id="tools">使えるツール</h2>
<ul>${TOOLS.map(([name, text]) => `<li><code>${name}</code>: ${escapeHtml(text)}</li>`).join('')}</ul>
<p>いずれも読み取り専用です。利用者のコメント（未確認）は返しません。</p>
<h2 id="api">開発者向けの API</h2>
<ul><li><a href="/llms.txt">llms.txt</a>: API の使い方と、AI 向けのサイトの案内</li><li><a href="${API_PATHS.openapi}">OpenAPI の定義</a></li><li><a href="${API_PATHS.places}?format=markdown">施設検索 API の応答の例</a></li></ul>
<p><a class="cta" href="/">地図で近くの割引を探す</a></p>
${FOOTER_HTML}`,
  });
};
