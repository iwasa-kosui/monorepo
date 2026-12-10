/**
 * ビルドのあとに、当たった社名ごとのページを作る。
 *
 * dist/hit/<slug>/index.html は、dist/index.html の OGP と X のカードを、その社名のものに差し替えたもの。
 * カードの画像（public/og/hit/<slug>.png）は、実際の筐体を撮って pnpm capture:og で作り、リポジトリに置いておく。
 */
import fs from 'node:fs';
import path from 'node:path';

import { COMPANIES, type Company } from '../src/domain/company.ts';
import { hitPageUrl, SITE_URL } from '../src/domain/share.ts';

const DIST = path.join(process.cwd(), 'dist');

const escapeAttribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** meta 要素の content を差し替える。見つからなければ止める（黙ってトップのカードのままにしない） */
const setMeta = (html: string, attribute: 'property' | 'name', key: string, value: string): string => {
  const pattern = new RegExp(`(<meta\\s+${attribute}="${key}"\\s+content=")[^"]*(")`);
  if (!pattern.test(html)) {
    throw new Error(`meta ${attribute}="${key}" が index.html にない`);
  }
  return html.replace(pattern, `$1${escapeAttribute(value)}$2`);
};

const setTag = (html: string, pattern: RegExp, replacement: string): string => {
  if (!pattern.test(html)) {
    throw new Error(`${pattern.source} が index.html にない`);
  }
  return html.replace(pattern, replacement);
};

const hitPage = (template: string, company: Company): string => {
  const title = `${company.legalName}がそろった | カガツク`;
  const url = hitPageUrl(company.slug);
  const image = `${SITE_URL}og/hit/${company.slug}.png`;
  const description = `${company.legalName}は、${company.business}`;
  const alt = `スロットのリールに「${company.front}」「${company.back}」がそろい、${company.legalName}と書かれている`;
  return [
    (html: string) => setTag(html, /<title>[^<]*<\/title>/, `<title>${escapeAttribute(title)}</title>`),
    (html: string) => setTag(html, /<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`),
    (html: string) => setMeta(html, 'property', 'og:title', title),
    (html: string) => setMeta(html, 'property', 'og:url', url),
    (html: string) => setMeta(html, 'property', 'og:image', image),
    (html: string) => setMeta(html, 'property', 'og:image:alt', alt),
    (html: string) => setMeta(html, 'name', 'description', description),
    (html: string) => setMeta(html, 'property', 'og:description', description),
    (html: string) => setMeta(html, 'name', 'twitter:description', description),
    (html: string) => setMeta(html, 'name', 'twitter:title', title),
    (html: string) => setMeta(html, 'name', 'twitter:image', image),
  ].reduce((html, apply) => apply(html), template);
};

const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
for (const company of COMPANIES) {
  if (!fs.existsSync(path.join(DIST, 'og/hit', `${company.slug}.png`))) {
    throw new Error(`${company.slug} のカード画像がない。pnpm capture:og で作る`);
  }
  const directory = path.join(DIST, 'hit', company.slug);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), hitPage(template, company));
}
console.log(`${COMPANIES.length} 社分のページを作った`);
