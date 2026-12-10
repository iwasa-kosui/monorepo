/**
 * ビルドのあとに、当たった社名ごとのページとカードの画像を作る。
 *
 * - dist/hit/<slug>/index.html: dist/index.html の OGP と X のカードを、その社名のものに差し替えたもの
 * - dist/og/hit/<slug>.png: その社名がそろったリールを描いた 1200×630 の画像
 */
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';

import { BACKS, COMPANIES, type Company, FRONTS } from '../src/domain/company.ts';
import { hitPageUrl, SITE_URL } from '../src/domain/share.ts';
import { inkOf } from '../src/scene/textures.ts';

const DIST = path.join(process.cwd(), 'dist');
const WIDTH = 1200;
const HEIGHT = 630;
const FONT_FAMILY = 'Dela Gothic One';

const loadFont = (subset: 'japanese' | 'latin'): Buffer =>
  fs.readFileSync(
    path.join(
      process.cwd(),
      'node_modules/@fontsource/dela-gothic-one/files',
      `dela-gothic-one-${subset}-400-normal.woff`,
    ),
  );

const fonts = [
  { name: FONT_FAMILY, data: loadFont('japanese'), weight: 400, style: 'normal' },
  { name: FONT_FAMILY, data: loadFont('latin'), weight: 400, style: 'normal' },
] as const;

/** 窓の幅に収まる文字の大きさ */
const fitSize = (text: string, width: number, max: number): number => Math.min(max, Math.floor(width / text.length));

const ReelWindow = ({ symbol, ink }: { readonly symbol: string; readonly ink: string }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 420,
      height: 250,
      background: 'linear-gradient(#a9a9a9, #f7f5ee 30%, #f7f5ee 70%, #a9a9a9)',
      color: ink,
      fontSize: fitSize(symbol, 380, 150),
    }}
  >
    {symbol}
  </div>
);

const Card = ({ company }: { readonly company: Company }) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      width: WIDTH,
      height: HEIGHT,
      background: '#0b0b0e',
      fontFamily: FONT_FAMILY,
    }}
  >
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        height: 110,
        padding: '0 48px',
        background: '#c40018',
        borderBottom: '14px solid #ffe100',
      }}
    >
      <span style={{ fontSize: 76, color: '#ffe100' }}>カガツク</span>
      <span style={{ fontSize: 30, color: '#ffffff' }}>カではじまる会社 全{COMPANIES.length}種</span>
    </div>
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexGrow: 1, position: 'relative' }}>
      <div style={{ display: 'flex', gap: 24, padding: 14, background: '#d8dbe3' }}>
        <ReelWindow symbol={company.front} ink={inkOf(FRONTS.indexOf(company.front))} />
        <ReelWindow symbol={company.back} ink={inkOf(BACKS.indexOf(company.back))} />
      </div>
      {/* 当たりの線は、文字にかからないよう窓の外の左右にだけ引く */}
      <div style={{ position: 'absolute', left: 96, width: 52, top: '50%', height: 8, background: '#ff2030' }} />
      <div style={{ position: 'absolute', right: 96, width: 52, top: '50%', height: 8, background: '#ff2030' }} />
    </div>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        height: 130,
        padding: '0 48px',
        background: '#ffe100',
        color: '#1a0004',
      }}
    >
      <span style={{ fontSize: 64 }}>{company.legalName}</span>
      <span style={{ fontSize: 56, color: '#c40018' }}>そろった！</span>
    </div>
  </div>
);

const renderPng = async (company: Company): Promise<Buffer> => {
  const svg = await satori(<Card company={company} />, { width: WIDTH, height: HEIGHT, fonts: [...fonts] });
  return new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng();
};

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
fs.mkdirSync(path.join(DIST, 'og/hit'), { recursive: true });
for (const company of COMPANIES) {
  fs.writeFileSync(path.join(DIST, 'og/hit', `${company.slug}.png`), await renderPng(company));
  const directory = path.join(DIST, 'hit', company.slug);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), hitPage(template, company));
}
console.log(`${COMPANIES.length} 社分のページとカードの画像を作った`);
