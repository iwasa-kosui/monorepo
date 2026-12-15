import { API_PATHS } from '../api/paths.ts';
import { Category } from '../domain/category.ts';
import { Condition } from '../domain/condition.ts';
import { Genre, type GenreId } from '../domain/genre.ts';
import type { Rule } from '../domain/rule.ts';
import { SITE_URL } from './url.ts';

/**
 * 検索エンジンと AI（LLM のクローラー）向けに、ビルド時に書き出す静的なファイル。
 * 地図の画面は JavaScript で描くので、JS を動かさないクローラーには中身が見えない。
 * そこで、割引の制度の一覧を HTML・テキストにして別に置く。
 */

export { SITE_URL };
export const SITE_NAME = '障害者割引マップ';
export const SITE_DESCRIPTION =
  '障害者手帳（身体・療育・精神）の提示で割引・無料になる博物館・美術館・動物園・水族館・公園・映画館・テーマパークなどを、地図とジャンル・地名で探せる無料のサイトです。介助者（付き添い）の料金や条件、公式ページへのリンクも載せています。';

/** 静的な割引一覧のパス */
export const DISCOUNTS_PATH = '/discounts/';

const escapeHtml = (s: string): string =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;');

/** Markdown の表やリストを壊す文字を逃がす */
const escapeMarkdown = (s: string): string => s.replace(/([\\`*_[\]<>|])/g, '\\$1').replace(/\s+/g, ' ');

/** JSON-LD を <script> に埋めるとき、</script> で閉じられないようにする */
export const jsonLdScript = (data: unknown): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;

/** 制度の確認日のうち最も新しいもの。sitemap の lastmod に使う（ビルドのたびに変わらないように） */
export const latestCheckedAt = (rules: readonly Rule[]): string =>
  rules.reduce((max, r) => (r.checkedAt > max ? r.checkedAt : max), '1970-01-01');

export type GenreGroup = Readonly<{ genre: GenreId; label: string; rules: readonly Rule[] }>;

/** ジャンルの並び順で分け、ジャンルの中は名前順にする。空のジャンルは出さない */
export const groupByGenre = (rules: readonly Rule[]): readonly GenreGroup[] =>
  Genre.all()
    .map((g) => ({
      genre: g.id,
      label: g.label,
      rules: rules.filter((r) => r.genre === g.id).toSorted((a, b) => a.title.localeCompare(b.title, 'ja')),
    }))
    .filter((g) => g.rules.length > 0);

export type Faq = Readonly<{ question: string; answer: string }>;

export const FAQ: readonly Faq[] = [
  {
    question: '障害者割引マップとは何ですか？',
    answer:
      '障害者手帳の提示で入場料・利用料が割引・無料になる施設を、地図で探せるサイトです。博物館・美術館、動物園・水族館、公園・庭園、寺社・史跡、映画館・劇場、テーマパーク、スポーツ施設・温浴施設、カラオケ、交通機関などを、ジャンルや地名、現在地から探せます。',
  },
  {
    question: '情報はどこから集めていますか？',
    answer:
      '自治体や運営者の公式ページで確かめた割引制度（出典の URL と確認日つき）を中心に、施設の台帳（OpenStreetMap から移した障害者料金を含む）、Overture Maps の店舗の情報をまとめています。各施設の詳細には、利用者のコメントも載ります（未確認）。',
  },
  {
    question: 'どの障害者手帳が使えますか？',
    answer:
      '多くの施設は身体障害者手帳・療育手帳（愛の手帳など）・精神障害者保健福祉手帳の3つを対象にしていますが、施設によって対象の手帳や等級、ミライロIDを使えるかが違います。各施設の「条件」と公式ページで確かめてください。',
  },
  {
    question: '介助者（付き添いの人）も割引になりますか？',
    answer:
      '介助者1名まで無料・割引になる施設が多くあります。介助者の扱いと人数は施設ごとに載せています。等級によって介助者が対象になるかが変わる施設もあります。',
  },
  {
    question: 'このサイトは無料で使えますか？',
    answer: 'このサイトは無料で、登録も要りません。スマートフォンとパソコンのブラウザで使えます。',
  },
  {
    question: '情報が古い・間違っているときは？',
    answer:
      '料金や制度は変わることがあります。お出かけ前に施設の公式ページで確かめてください。実際に使えた割引や変わっていた料金は、地図の施設の詳細からコメントで知らせてください。',
  },
];

const absolute = (path: string): string => new URL(path, SITE_URL).href;

const ORGANIZATION = { '@type': 'Person', name: 'kosui', url: 'https://kosui.me/' } as const;

/** トップページ（地図）の構造化データ */
export const homeJsonLd = (rules: readonly Rule[]): unknown => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${absolute('/')}#website`,
      url: absolute('/'),
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: 'ja',
      publisher: ORGANIZATION,
    },
    {
      '@type': 'WebApplication',
      '@id': `${absolute('/')}#app`,
      name: SITE_NAME,
      url: absolute('/'),
      description: SITE_DESCRIPTION,
      applicationCategory: 'TravelApplication',
      operatingSystem: 'Web',
      inLanguage: 'ja',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
      author: ORGANIZATION,
      audience: { '@type': 'PeopleAudience', audienceType: '障害者手帳を持つ人とその介助者' },
    },
    {
      '@type': 'Dataset',
      '@id': `${absolute(DISCOUNTS_PATH)}#dataset`,
      name: '障害者手帳で割引・無料になる施設と制度の一覧',
      description:
        `自治体や運営者の公式ページで確かめた障害者割引の制度 ${rules.length} 件と、施設の台帳（OpenStreetMap から移した障害者料金を含む）・Overture Maps の店舗の情報。`,
      url: absolute(DISCOUNTS_PATH),
      inLanguage: 'ja',
      isAccessibleForFree: true,
      dateModified: latestCheckedAt(rules),
      spatialCoverage: { '@type': 'Place', name: '日本' },
      creator: ORGANIZATION,
      license: 'https://opendatacommons.org/licenses/odbl/',
      distribution: [
        { '@type': 'DataDownload', encodingFormat: 'text/markdown', contentUrl: absolute('/llms-full.txt') },
        { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: absolute('/api/places') },
      ],
    },
    {
      '@type': 'WebAPI',
      '@id': `${absolute('/')}#api`,
      name: `${SITE_NAME} API`,
      description:
        '障害者手帳で割引・無料になる施設を、キーワード・位置・ジャンル・条件で探す読み取り専用の API と MCP サーバー',
      url: absolute(API_PATHS.places),
      documentation: absolute('/llms.txt'),
      provider: ORGANIZATION,
      isAccessibleForFree: true,
    },
    {
      '@type': 'FAQPage',
      '@id': `${absolute('/')}#faq`,
      mainEntity: FAQ.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    },
  ],
});

/**
 * トップページの #root に入れておく、JS を動かさない読み手向けの本文。
 * React が描き始めると置き換わる。
 */
export const homeFallbackHtml = (rules: readonly Rule[]): string => {
  const groups = groupByGenre(rules);
  return [
    `<main class="seo-fallback">`,
    `<h1>${escapeHtml(SITE_NAME)}</h1>`,
    `<p>${escapeHtml(SITE_DESCRIPTION)}</p>`,
    `<p>地図を使うには JavaScript を有効にしてください。<a href="${DISCOUNTS_PATH}">割引の制度の一覧（${rules.length} 件）</a>は JavaScript なしで読めます。</p>`,
    `<h2>ジャンル</h2>`,
    `<ul>${
      groups
        .map((g) =>
          `<li><a href="${DISCOUNTS_PATH}#${g.genre}">${escapeHtml(g.label)}（${g.rules.length} 件）</a></li>`
        )
        .join('')
    }</ul>`,
    `<h2>よくある質問</h2>`,
    FAQ.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`).join(''),
    `</main>`,
  ].join('\n');
};

const ruleHtml = (r: Rule): string =>
  [
    `<li id="rule-${r.id}">`,
    `<h3>${escapeHtml(r.title)}</h3>`,
    `<dl>`,
    `<dt>本人</dt><dd>${escapeHtml(r.disabled)}</dd>`,
    `<dt>介助者</dt><dd>${escapeHtml(r.assistant ?? '記載なし')}</dd>`,
    r.eligibility === 'residents' ? '<dt>対象</dt><dd>その自治体に住む人（住民限定）</dd>' : '',
    r.conditions ? `<dt>条件</dt><dd>${escapeHtml(r.conditions)}</dd>` : '',
    `<dt>出典</dt><dd><a href="${escapeHtml(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${
      escapeHtml(r.sourceUrl)
    }</a>（${r.checkedAt} 確認）</dd>`,
    `</dl>`,
    `</li>`,
  ].join('');

/** 割引の制度の一覧ページ（/discounts/） */
export const discountsHtml = (rules: readonly Rule[]): string => {
  const groups = groupByGenre(rules);
  const url = absolute(DISCOUNTS_PATH);
  const title = `障害者手帳で割引・無料になる施設の一覧（${rules.length} 件）| ${SITE_NAME}`;
  const description =
    `障害者手帳の提示で割引・無料になる博物館・動物園・水族館・公園・映画館・テーマパークなど ${rules.length} 件の料金・介助者の扱い・条件を、公式ページへのリンクつきでまとめた一覧です。`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: title,
        description,
        inLanguage: 'ja',
        dateModified: latestCheckedAt(rules),
        isPartOf: { '@id': `${absolute('/')}#website` },
        mainEntity: { '@id': `${url}#dataset` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: absolute('/') },
          { '@type': 'ListItem', position: 2, name: '割引の制度の一覧', item: url },
        ],
      },
    ],
  };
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
<link rel="alternate" type="text/markdown" href="/llms-full.txt" title="同じ内容の Markdown" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${absolute('/og.png')}" />
<meta property="og:locale" content="ja_JP" />
<meta name="twitter:card" content="summary_large_image" />
${jsonLdScript(jsonLd)}
<style>
body{margin:0;font-family:"Noto Sans JP",system-ui,sans-serif;line-height:1.7;color:#1a1a1a;background:#fff}
main{max-width:48rem;margin:0 auto;padding:1.5rem 1rem 4rem}
a{color:#0017c1}
a:focus-visible{outline:4px solid #000;outline-offset:2px;background:#ffd43d}
h1{font-size:1.75rem;line-height:1.4}
h2{margin-top:2.5rem;padding-bottom:.25rem;border-bottom:2px solid #0017c1}
h3{margin:0 0 .25rem;font-size:1.0625rem}
ul.rules{list-style:none;padding:0}
ul.rules>li{padding:1rem 0;border-bottom:1px solid #ccc}
dl{display:grid;grid-template-columns:5em 1fr;gap:.125rem .5rem;margin:0}
dt{font-weight:700;color:#4d4d4d}
dd{margin:0;overflow-wrap:anywhere}
.lead{font-size:1.0625rem}
.cta{display:inline-block;margin:.5rem 0;padding:.75rem 1rem;border-radius:8px;background:#0017c1;color:#fff;font-weight:700}
</style>
</head>
<body>
<main>
<nav aria-label="パンくず"><a href="/">${SITE_NAME}</a> › 割引の制度の一覧</nav>
<h1>障害者手帳で割引・無料になる施設の一覧</h1>
<p class="lead">自治体や運営者の公式ページで確かめた、障害者手帳（身体・療育・精神）の提示で割引・無料になる施設と制度 ${rules.length} 件です。料金・介助者の扱い・条件と、出典の公式ページを載せています。</p>
<p>料金や制度は変わることがあります。お出かけ前に公式ページで確かめてください。最終確認日: ${latestCheckedAt(rules)}</p>
<p><a class="cta" href="/">地図で近くの割引を探す</a></p>
<nav aria-labelledby="toc"><h2 id="toc">ジャンル</h2><ul>${
    groups.map((g) => `<li><a href="#${g.genre}">${escapeHtml(g.label)}（${g.rules.length} 件）</a></li>`).join('')
  }</ul></nav>
${
    groups
      .map(
        (g) =>
          `<section aria-labelledby="${g.genre}"><h2 id="${g.genre}">${escapeHtml(g.label)}</h2><ul class="rules">${
            g.rules.map(ruleHtml).join('\n')
          }</ul></section>`,
      )
      .join('\n')
  }
<footer><p>このほか、施設の台帳の料金と利用者のコメントは<a href="/">地図</a>で見られます。地図データ © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>、店舗データ © <a href="https://docs.overturemaps.org/attribution/">Overture Maps Foundation</a></p></footer>
</main>
</body>
</html>
`;
};

/** llms.txt に載せる API の使い方 */
export const apiGuide = (): string => {
  const places = absolute(API_PATHS.places);
  const example = (params: Record<string, string>): string => `${places}?${new URLSearchParams(params).toString()}`;
  return `読み取り専用で、認証は要りません。どこからでも呼べます（CORS を許可）。施設の一覧を丸ごと読むより、条件で絞って必要な件数だけ取ってください。

- [OpenAPI の定義](${absolute(API_PATHS.openapi)}): 下の REST API の定義
- MCP サーバー: \`${
    absolute(API_PATHS.mcp)
  }\`（Streamable HTTP。認証なし）。ツールは \`search_places\`（探す）・\`get_place\`（1 件の詳細）・\`list_filters\`（絞り込みに使える値）

### GET ${API_PATHS.places}

障害者割引のある場所を探します。キーワードがあれば当たりのよい順、次に中心から近い順に並べます。

- \`q\`: キーワード。空白で区切った語すべてに当たる場所を返す。施設名・地名（「上野」「京都市」）・種類（「水族館」「映画」）・条件（「無料」「ミライロ」）に当たる
- \`near\`: 「緯度,経度」（または \`lat\` と \`lon\`）。近い順に並べ、結果に \`distance_km\` を付ける
- \`radius_km\`: \`near\` からこの距離（km）以内だけにする（最大 200）
- \`genre\`: ジャンル（カンマ区切り。いずれかに当たる）: ${
    Genre.all().map((g) => `\`${g.id}\`（${g.label}）`).join('、')
  }
- \`category\`: 種類（カンマ区切り。いずれかに当たる）: ${
    Category.all().map((c) => `\`${c.id}\`（${c.label}）`).join('、')
  }
- \`prefecture\`: 都道府県（「東京都」「北海道」のように正式な名前）
- \`conditions\`: 条件（カンマ区切り。すべて満たす）: ${
    Condition.all().map((c) => `\`${c.id}\`（${c.label}）`).join('、')
  }
- \`include_chains\`: \`false\` でチェーンの店（カラオケ・映画館・レンタカーなど）を外す（既定は \`true\`）
- \`limit\`（既定 10、最大 50）・\`offset\`: 件数と、続きを取るときに飛ばす件数
- \`format\`: \`json\`（既定）か \`markdown\`（短い文章で返す）

結果の各場所には、本人（\`target: disabled\`）と介助者（\`target: assistant\`）の料金（\`price\`）・無料か（\`free\`）・条件（\`note\`）・住民限定か（\`residents_only\`）・出典の公式ページ（\`source_url\`）と、地図で開く URL（\`map_url\`）が入ります。

例:

- 上野で本人が無料になる博物館・美術館: ${
    example({ q: '上野', genre: 'museum', conditions: 'free', format: 'markdown' })
  }
- 東京駅から 3km 以内: ${example({ near: '35.6812,139.7671', radius_km: '3' })}
- 北海道で本人が無料になる動物園: ${example({ prefecture: '北海道', category: 'zoo', conditions: 'free' })}

### GET ${API_PATHS.places}/{id}

場所 1 件の詳細。\`id\` は検索結果の \`id\`（例: \`node/123\`）。\`format=markdown\` も使えます。

### GET ${API_PATHS.filters}

ジャンル・種類・条件・都道府県の id と名前、それぞれの件数。`;
};

/** https://llmstxt.org/ の形式の案内 */
export const llmsTxt = (rules: readonly Rule[]): string => {
  const groups = groupByGenre(rules);
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

日本国内で、障害者手帳の提示により入場料・利用料が割引・無料になる施設を地図で探せる Web サイトです。
情報の出どころは、自治体や運営者の公式ページで確かめた割引制度（${rules.length} 件、出典 URL と確認日つき）、施設の台帳（OpenStreetMap から移した障害者料金を含む）、Overture Maps の店舗の情報です。地図の施設の詳細には、確かめていない利用者のコメントも載ります。
料金は変わることがあるため、利用者には施設の公式ページで確かめるよう案内してください。

## 主なページ

- [地図](${absolute('/')}): ジャンル・地名・現在地で割引のある施設を探す（JavaScript が必要）
- [割引の制度の一覧](${absolute(DISCOUNTS_PATH)}): 公式ページで確かめた制度 ${rules.length} 件の HTML
- [割引の制度の一覧（Markdown）](${absolute('/llms-full.txt')}): 上と同じ内容の Markdown
- [API の定義（OpenAPI）](${absolute(API_PATHS.openapi)}): 場所を条件で探す API。使い方は下の「API」に書いています

## ジャンル

${groups.map((g) => `- ${g.label}: ${g.rules.length} 件`).join('\n')}

## API（LLM・エージェント向け）

${apiGuide()}

## データ

- [施設のデータ（JSON）](${
    absolute('/api/places')
  }): 制度と施設の台帳に Overture Maps の情報を補って作った施設の一覧（7MB ほど。探すときは上の API を使ってください）

## よくある質問

${FAQ.map((f) => `### ${f.question}\n\n${f.answer}`).join('\n\n')}
`;
};

/** 制度をすべて Markdown にしたもの */
export const llmsFullTxt = (rules: readonly Rule[]): string => {
  const groups = groupByGenre(rules);
  const body = groups
    .map(
      (g) =>
        `## ${g.label}\n\n${
          g.rules
            .map((r) =>
              [
                `### ${escapeMarkdown(r.title)}`,
                '',
                `- 本人: ${escapeMarkdown(r.disabled)}`,
                `- 介助者: ${escapeMarkdown(r.assistant ?? '記載なし')}`,
                ...(r.eligibility === 'residents' ? ['- 対象: その自治体に住む人（住民限定）'] : []),
                ...(r.conditions ? [`- 条件: ${escapeMarkdown(r.conditions)}`] : []),
                `- 出典: ${r.sourceUrl}（${r.checkedAt} 確認）`,
              ].join('\n')
            )
            .join('\n\n')
        }`,
    )
    .join('\n\n');
  return `# ${SITE_NAME}: 障害者手帳で割引・無料になる施設の一覧

> 自治体や運営者の公式ページで確かめた、障害者手帳の提示で割引・無料になる施設と制度 ${rules.length} 件。最終確認日 ${
    latestCheckedAt(rules)
  }。料金は変わることがあるため、利用前に出典のページで確かめてください。

地図: ${absolute('/')}
HTML 版: ${absolute(DISCOUNTS_PATH)}
場所を条件で探す API: ${absolute(API_PATHS.openapi)}（使い方は ${absolute('/llms.txt')}）

${body}
`;
};

/** AI の検索・回答に使うクローラーも含めてすべて許可する。確かめていない利用者のコメントだけは拾わせない */
export const robotsTxt = (): string =>
  `User-agent: *
Allow: /
Disallow: /api/comments

Sitemap: ${absolute('/sitemap.xml')}
`;

export const sitemapXml = (rules: readonly Rule[]): string => {
  const lastmod = latestCheckedAt(rules);
  const urls = [absolute('/'), absolute(DISCOUNTS_PATH)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
};
