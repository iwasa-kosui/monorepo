import type { Plugin } from 'vite';

import { withBeacon } from '../src/analytics/beacon.ts';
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
const files = (beaconToken: string | undefined): Readonly<Record<string, string>> => ({
  [`${DISCOUNTS_PATH.slice(1)}index.html`]: withBeacon(discountsHtml(RULES), beaconToken),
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
 * beaconToken があれば、HTML に Cloudflare Web Analytics のビーコンも入れる。
 */
export const seoPlugin = ({ beaconToken }: Readonly<{ beaconToken?: string | undefined }> = {}): Plugin => ({
  name: 'disability-discount-map-seo',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      withBeacon(html, beaconToken)
        .replace('</head>', `    ${jsonLdScript(homeJsonLd(RULES))}\n  </head>`)
        .replace('<div id="root"></div>', `<div id="root">${homeFallbackHtml(RULES)}</div>`),
  },
  generateBundle() {
    for (const [fileName, source] of Object.entries(files(beaconToken))) {
      this.emitFile({ type: 'asset', fileName, source });
    }
  },
  // pnpm dev でも同じファイルを見られるようにする
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '').split('?')[0] ?? '';
      const key = path === DISCOUNTS_PATH ? `${DISCOUNTS_PATH.slice(1)}index.html` : path.slice(1);
      const source = files(beaconToken)[key];
      if (source === undefined) return next();
      res.setHeader('content-type', CONTENT_TYPES[key.split('.').pop() ?? ''] ?? 'text/plain');
      res.end(source);
    });
  },
});
