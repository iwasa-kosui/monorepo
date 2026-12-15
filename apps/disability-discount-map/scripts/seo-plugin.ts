import type { Plugin } from 'vite';

import { API_PATHS } from '../src/api/paths.ts';
import { RULES } from '../src/domain/rules.ts';
import {
  DISCOUNTS_PATH,
  discountsHtml,
  homeFallbackHtml,
  homeJsonLd,
  jsonLdScript,
  llmsFullTxt,
  llmsTxt,
  robotsTxt,
  sitemapXml,
} from '../src/seo/site.ts';

/** ビルド時に書き出すファイル（パスは dist からの相対） */
const files = (): Readonly<Record<string, string>> => ({
  [`${DISCOUNTS_PATH.slice(1)}index.html`]: discountsHtml(RULES),
  'llms.txt': llmsTxt(RULES),
  'llms-full.txt': llmsFullTxt(RULES),
  'robots.txt': robotsTxt(),
  'sitemap.xml': sitemapXml(RULES),
});

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  html: 'text/html; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
};

/**
 * 検索エンジンと AI 向けのファイルを書き出し、index.html に構造化データと JS なしで読める本文を入れる。
 */
export const seoPlugin = (): Plugin => ({
  name: 'disability-discount-map-seo',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replace(
          '</head>',
          `    <link rel="service-desc" href="${API_PATHS.openapi}" type="application/vnd.oai.openapi+json" />\n    ${
            jsonLdScript(homeJsonLd(RULES))
          }\n  </head>`,
        )
        .replace('<div id="root"></div>', `<div id="root">${homeFallbackHtml(RULES)}</div>`),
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
      const key = path === DISCOUNTS_PATH ? `${DISCOUNTS_PATH.slice(1)}index.html` : path.slice(1);
      const source = files()[key];
      if (source === undefined) return next();
      res.setHeader('content-type', CONTENT_TYPES[key.split('.').pop() ?? ''] ?? 'text/plain');
      res.end(source);
    });
  },
});
