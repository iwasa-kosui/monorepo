import { API_PATHS } from '../api/paths.ts';
import { CHANGELOG } from '../data/changelog.ts';
import { Category } from '../domain/category.ts';
import { Condition } from '../domain/condition.ts';
import { Genre, type GenreId } from '../domain/genre.ts';
import type { Rule } from '../domain/rule.ts';
import {
  absolute,
  AI_LINKS_HTML,
  breadcrumbHtml,
  breadcrumbJsonLd,
  CHANGELOG_PATH,
  escapeHtml,
  escapeMarkdown,
  jsonLdScript,
  pageHtml,
  SITE_NAME,
} from './layout.ts';
import { SITE_URL } from './url.ts';

/**
 * 検索エンジンと AI（LLM のクローラー）向けに、ビルド時に書き出す静的なファイル。
 * 地図の画面は JavaScript で描くので、JS を動かさないクローラーには中身が見えない。
 * そこで、割引の制度の一覧を HTML・テキストにして別に置く。
 */

export { jsonLdScript, SITE_NAME, SITE_URL };
export const SITE_DESCRIPTION =
  '障害者手帳（身体・療育・精神）の提示で割引・無料になる博物館・美術館・動物園・水族館・公園・映画館・テーマパークなどを、地図とジャンル・地名で探せる無料のサイトです。介助者（付き添い）の料金や条件、公式ページへのリンクも載せています。';

/** 静的な割引一覧のパスと名前。「障害者割引 一覧」で探す人に見つけてもらえるよう、題・見出し・リンクの文言をこの名前にそろえる */
export const DISCOUNTS_LABEL = '障害者割引一覧';
export const DISCOUNTS_PATH = '/discounts/';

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

const ORGANIZATION = { '@type': 'Person', name: 'kosui', url: 'https://kosui.me/' } as const;

/** 検索結果にドメイン（kosui.me）ではなく出してほしいサイト名の、別の呼び方 */
export const SITE_ALTERNATE_NAMES = ['割引マップ'] as const;

/**
 * サイト名の構造化データ。Google の検索結果のサイト名に使われる。
 * Google の案内（https://developers.google.com/search/docs/appearance/site-names）に合わせ、
 * トップページに WebSite だけの JSON-LD として置く
 */
export const websiteJsonLd = (): unknown => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${absolute('/')}#website`,
  name: SITE_NAME,
  alternateName: SITE_ALTERNATE_NAMES,
  url: absolute('/'),
  description: SITE_DESCRIPTION,
  inLanguage: 'ja',
  publisher: ORGANIZATION,
});

/** トップページ（地図）の構造化データ。WebSite は websiteJsonLd に分けてある */
export const homeJsonLd = (rules: readonly Rule[]): unknown => ({
  '@context': 'https://schema.org',
  '@graph': [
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
      name: `${DISCOUNTS_LABEL}（障害者手帳で割引・無料になる施設と制度）`,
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
export const homeFallbackHtml = (rules: readonly Rule[], hubs: Hubs = NO_HUBS): string => {
  const groups = groupByGenre(rules);
  return [
    `<main class="seo-fallback">`,
    `<h1>${escapeHtml(SITE_NAME)}</h1>`,
    `<p>${escapeHtml(SITE_DESCRIPTION)}</p>`,
    `<p>地図を使うには JavaScript を有効にしてください。<a href="${DISCOUNTS_PATH}">${DISCOUNTS_LABEL}（${rules.length} 件）</a>は JavaScript なしで読めます。</p>`,
    `<h2>ジャンル</h2>`,
    `<ul>${
      groups
        .map((g) =>
          `<li><a href="${DISCOUNTS_PATH}#${g.genre}">${escapeHtml(g.label)}（${g.rules.length} 件）</a></li>`
        )
        .join('')
    }</ul>`,
    hubLinksHtml('都道府県から探す', 'prefectures', hubs.prefectures),
    hubLinksHtml('施設の種類から探す', 'categories', hubs.categories),
    `<h2>よくある質問</h2>`,
    FAQ.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`).join(''),
    `<p><a href="${CHANGELOG_PATH}">更新履歴</a></p>`,
    AI_LINKS_HTML,
    `</main>`,
  ].join('\n');
};

// URL の全文を文字でも書くとページが重くなる（Google は HTML の先頭 2MB しか読まない）ので、リンクの文字はドメインだけにする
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
      escapeHtml(new URL(r.sourceUrl).hostname)
    } の公式ページ</a>（${r.checkedAt} 確認）</dd>`,
    `</dl>`,
    `</li>`,
  ].join('');

/** 都道府県別・種類別のページへのリンク（src/seo/pages.ts が作る） */
export type HubLink = Readonly<{ path: string; label: string; count: number }>;
export type Hubs = Readonly<{ prefectures: readonly HubLink[]; categories: readonly HubLink[] }>;

const NO_HUBS: Hubs = { prefectures: [], categories: [] };

export const hubLinksHtml = (heading: string, id: string, links: readonly HubLink[]): string =>
  links.length === 0
    ? ''
    : `<nav aria-labelledby="${id}"><h2 id="${id}">${escapeHtml(heading)}</h2><ul class="links">${
      links.map((l) => `<li><a href="${l.path}">${escapeHtml(l.label)}（${l.count}）</a></li>`).join('')
    }</ul></nav>`;

/** 障害者割引一覧のページ（/discounts/） */
export const discountsHtml = (rules: readonly Rule[], hubs: Hubs = NO_HUBS): string => {
  const groups = groupByGenre(rules);
  const url = absolute(DISCOUNTS_PATH);
  const title = `${DISCOUNTS_LABEL}: 障害者手帳で割引・無料になる施設 ${rules.length} 件 | ${SITE_NAME}`;
  const description =
    `全国の障害者割引の一覧です。障害者手帳の提示で割引・無料になる博物館・動物園・水族館・公園・映画館・テーマパークなど ${rules.length} 件の料金・介助者の扱い・条件を、公式ページへのリンクつきでまとめました。`;
  const crumbs = [{ name: DISCOUNTS_LABEL, path: DISCOUNTS_PATH }];
  return pageHtml({
    path: DISCOUNTS_PATH,
    title,
    description,
    markdownPath: '/llms-full.txt',
    jsonLd: [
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
      breadcrumbJsonLd(crumbs),
    ],
    main: `${breadcrumbHtml(crumbs)}
<h1>${DISCOUNTS_LABEL}</h1>
<p class="lead">全国の障害者割引の一覧です。自治体や運営者の公式ページで確かめた、障害者手帳（身体・療育・精神）の提示で割引・無料になる施設と制度 ${rules.length} 件です。料金・介助者の扱い・条件と、出典の公式ページを載せています。</p>
<p>料金や制度は変わることがあります。お出かけ前に公式ページで確かめてください。最終確認日: ${latestCheckedAt(rules)}</p>
<p><a class="cta" href="/">地図で近くの割引を探す</a></p>
${hubLinksHtml('都道府県から探す', 'prefectures', hubs.prefectures)}
${hubLinksHtml('施設の種類から探す', 'categories', hubs.categories)}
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
<footer><p><a href="${CHANGELOG_PATH}">更新履歴</a></p>${AI_LINKS_HTML}<p>このほか、施設の台帳の料金と利用者のコメントは<a href="/">地図</a>で見られます。地図データ © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>、店舗データ © <a href="https://docs.overturemaps.org/attribution/">Overture Maps Foundation</a></p></footer>`,
  });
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

/** llms.txt の、都道府県別・種類別のページの一覧。AI が読みやすい Markdown 版に張る */
const hubsMarkdown = (heading: string, links: readonly HubLink[]): string =>
  links.length === 0
    ? ''
    : `\n## ${heading}\n\n${
      links.map((l) => `- [${l.label}（${l.count} 件）](${absolute(`${l.path}index.md`)})`).join('\n')
    }\n`;

/** https://llmstxt.org/ の形式の案内 */
export const llmsTxt = (rules: readonly Rule[], hubs: Hubs = NO_HUBS): string => {
  const groups = groupByGenre(rules);
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

日本国内で、障害者手帳の提示により入場料・利用料が割引・無料になる施設を地図で探せる Web サイトです。
情報の出どころは、自治体や運営者の公式ページで確かめた割引制度（${rules.length} 件、出典 URL と確認日つき）、施設の台帳（OpenStreetMap から移した障害者料金を含む）、Overture Maps の店舗の情報です。地図の施設の詳細には、確かめていない利用者のコメントも載ります。
料金は変わることがあるため、利用者には施設の公式ページで確かめるよう案内してください。

## 主なページ

- [地図](${absolute('/')}): ジャンル・地名・現在地で割引のある施設を探す（JavaScript が必要）
- [${DISCOUNTS_LABEL}](${absolute(DISCOUNTS_PATH)}): 公式ページで確かめた制度 ${rules.length} 件の HTML
- [${DISCOUNTS_LABEL}（Markdown）](${absolute('/llms-full.txt')}): 上と同じ内容の Markdown
- [API の定義（OpenAPI）](${absolute(API_PATHS.openapi)}): 場所を条件で探す API。使い方は下の「API」に書いています

## ジャンル

${groups.map((g) => `- ${g.label}: ${g.rules.length} 件`).join('\n')}
${hubsMarkdown('都道府県別', hubs.prefectures)}${hubsMarkdown('施設の種類別', hubs.categories)}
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

/**
 * AI の検索・回答に使うクローラーも含めてすべて許可する。確かめていない利用者のコメントと、API が読む索引だけは拾わせない。
 * Content-Signal（https://contentsignals.org/）で、検索と AI の回答には使ってよく、AI の学習には使わないでほしいことを示す
 */
export const robotsTxt = (): string =>
  `User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /api/comments
Disallow: /data/

Sitemap: ${absolute('/sitemap.xml')}
`;

export const sitemapXml = (rules: readonly Rule[], paths: readonly string[] = []): string => {
  const lastmod = latestCheckedAt(rules);
  // llms.txt・llms-full.txt も載せ、AI のクローラーが見つけやすいようにする。各ページの Markdown 版は HTML と同じ内容なので載せない
  const urls = [
    absolute('/'),
    absolute(DISCOUNTS_PATH),
    ...paths.map(absolute),
    absolute('/llms.txt'),
    absolute('/llms-full.txt'),
  ].map((loc) => ({ loc, lastmod }));
  // 更新履歴は、制度の確認日ではなく最後に書いた日を載せる
  urls.push({ loc: absolute(CHANGELOG_PATH), lastmod: CHANGELOG[0]?.date ?? lastmod });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
};
