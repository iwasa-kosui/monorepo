import type { Plugin } from 'vite';

import { API_PATHS } from '../src/api/paths.ts';
import { CHANGELOG } from '../src/data/changelog.ts';
import { PLACE_AREAS } from '../src/data/place-areas.ts';
import { RULES } from '../src/domain/rules.ts';
import { changelogHtml } from '../src/seo/changelog.ts';
import { contactHtml } from '../src/seo/contact.ts';
import { CHANGELOG_PATH, CONTACT_PATH, PRIVACY_PATH } from '../src/seo/layout.ts';
import { buildSeoPages } from '../src/seo/pages.ts';
import { privacyHtml } from '../src/seo/privacy.ts';
import { ruleAreas } from '../src/seo/rule-areas.ts';
import {
  DISCOUNTS_PATH,
  discountsHtml,
  homeFallbackHtml,
  homeJsonLd,
  jsonLdScript,
  latestCheckedAt,
  llmsFullTxt,
  llmsTxt,
  robotsTxt,
  sitemapXml,
  websiteJsonLd,
} from '../src/seo/site.ts';
import { placeIndex } from './places-source.ts';

let seoPages: ReturnType<typeof buildSeoPages> | undefined;
/** 都道府県別・種類別のページ（src/seo/pages.ts）。場所のデータから作るので、ビルドの間は使い回す */
const pages = () => (seoPages ??= buildSeoPages({ index: placeIndex(), lastmod: latestCheckedAt(RULES) }));

/** ビルド時に書き出すファイル（パスは dist からの相対） */
const files = (): Readonly<Record<string, string>> => {
  const { pages: list, hubs } = pages();
  return {
    [`${DISCOUNTS_PATH.slice(1)}index.html`]: discountsHtml(RULES, hubs, ruleAreas(placeIndex(), RULES, PLACE_AREAS)),
    [`${CHANGELOG_PATH.slice(1)}index.html`]: changelogHtml(CHANGELOG),
    [`${CONTACT_PATH.slice(1)}index.html`]: contactHtml(),
    [`${PRIVACY_PATH.slice(1)}index.html`]: privacyHtml(),
    ...Object.fromEntries(
      list.flatMap((p) => [[`${p.path.slice(1)}index.html`, p.html], [`${p.path.slice(1)}index.md`, p.markdown]]),
    ),
    'llms.txt': llmsTxt(RULES, hubs),
    'llms-full.txt': llmsFullTxt(RULES),
    'robots.txt': robotsTxt(),
    'sitemap.xml': sitemapXml(RULES, list.map((p) => p.path)),
  };
};

const HUBS_MODULE = 'virtual:hubs';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  html: 'text/html; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
};

/**
 * 検索エンジンと AI 向けのファイルを書き出し、index.html に構造化データと JS なしで読める本文を入れる。
 */
export const seoPlugin = (): Plugin => ({
  name: 'disability-discount-map-seo',
  // 作ったページへのリンクを、地図の画面にも渡す
  resolveId: (id) => (id === HUBS_MODULE ? `\0${HUBS_MODULE}` : undefined),
  load: (id) => (id === `\0${HUBS_MODULE}` ? `export const HUBS = ${JSON.stringify(pages().hubs)};` : undefined),
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replace(
          '</head>',
          `    <link rel="service-desc" href="${API_PATHS.openapi}" type="application/vnd.oai.openapi+json" />\n    ${
            jsonLdScript(websiteJsonLd())
          }\n    ${jsonLdScript(homeJsonLd(RULES))}\n  </head>`,
        )
        .replace('<div id="root"></div>', `<div id="root">${homeFallbackHtml(RULES, pages().hubs)}</div>`),
  },
  generateBundle() {
    for (const [fileName, source] of Object.entries(files())) {
      this.emitFile({ type: 'asset', fileName, source });
    }
  },
  // pnpm dev でも同じファイルを見られるようにする
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '').split('?')[0] ?? '';
      const key = path.endsWith('/') ? `${path.slice(1)}index.html` : path.slice(1);
      const source = files()[key];
      if (source === undefined) return next();
      res.setHeader('content-type', CONTENT_TYPES[key.split('.').pop() ?? ''] ?? 'text/plain');
      res.end(source);
    });
  },
});
