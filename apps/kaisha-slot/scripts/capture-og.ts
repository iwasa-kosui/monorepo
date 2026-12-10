/**
 * カードの画像を、実際に動いている筐体を撮って作る。
 *
 * pnpm build のあとに pnpm capture:og で動かし、できた画像（public/og.png と public/og/hit/<slug>.png）をコミットする。
 * CI ではブラウザを動かさないので、画像はリポジトリに置いておく。
 * Chromium は Playwright のものを使う。別の場所にあるときは CHROMIUM_PATH で渡す。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type Browser, chromium } from 'playwright-core';
import { preview } from 'vite';

import { COMPANIES } from '../src/domain/company.ts';

const PORT = 4174;
const CONCURRENCY = Math.max(1, Math.min(6, Math.floor(os.availableParallelism() / 2)));
const ORIGIN = `http://localhost:${PORT}`;
const PUBLIC = path.join(process.cwd(), 'public');

type Card = {
  readonly pathname: string;
  readonly output: string;
  readonly title: string;
};

const cards: readonly Card[] = [
  {
    pathname: '/',
    output: 'og.png',
    title: 'カガツク',
  },
  ...COMPANIES.map((company) => ({
    pathname: `/hit/${company.slug}/`,
    output: `og/hit/${company.slug}.png`,
    title: company.legalName,
  })),
];

/** 筐体の上半分（データカウンターから操作台まで）を撮る */
const shoot = async (browser: Browser, pathname: string): Promise<Buffer> => {
  const page = await browser.newPage({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 3 });
  await page.goto(`${ORIGIN}${pathname}`);
  await page.addStyleTag({ content: '.toolbar { display: none !important; }' });
  await page.evaluate(() => document.fonts.ready);
  // フォントの読み込みと、クレジットの数字が数え終わるのを待つ（GPU のない環境ではコマ落ちして遅い）
  await page.waitForTimeout(8000);
  const shot = await page.screenshot({ clip: { x: 0, y: 62, width: 430, height: 508 } });
  await page.close();
  return shot;
};

const escapeHtml = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const CARD_STYLE = `
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; background: #0d0a08; }
  .card {
    position: relative;
    display: flex;
    width: 1200px;
    height: 630px;
    background:
      radial-gradient(ellipse 520px 420px at 300px 300px, rgb(255 150 40 / 0.22), transparent 70%),
      linear-gradient(180deg, #17110c, #0a0806);
  }
  .shot {
    flex: none;
    height: 630px;
    margin-left: 40px;
    filter: drop-shadow(0 18px 30px rgb(0 0 0 / 0.7));
  }
  .text {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 28px;
    padding: 0 64px 0 48px;
  }
  h1 {
    font-family: 'Kagatsuku Ke', 'Dela Gothic One', sans-serif;
    font-weight: 400;
    color: #ffe100;
    text-shadow: 6px 6px 0 #6b0010;
    line-height: 1.15;
    white-space: nowrap;
  }
  .site {
    font-family: 'DotGothic16', sans-serif;
    font-size: 26px;
    color: #a8977a;
  }
`;

/** 撮った筐体と社名を、1200×630 のカードに並べる */
const compose = async (browser: Browser, shot: Buffer, card: Card): Promise<Buffer> => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  // アプリのページを開いて、同じフォントを使う
  await page.goto(`${ORIGIN}/`);
  const titleSize = Math.min(120, Math.floor(500 / card.title.length));
  await page.evaluate(
    ({ html, style }) => {
      document.body.innerHTML = html;
      const element = document.createElement('style');
      element.textContent = style;
      document.head.append(element);
    },
    {
      style: CARD_STYLE,
      html: `<div class="card">
        <img class="shot" src="data:image/png;base64,${shot.toString('base64')}" alt="">
        <div class="text">
          <h1 style="font-size: ${titleSize}px">${escapeHtml(card.title)}</h1>
          <p class="site">slot.kosui.me</p>
        </div>
      </div>`,
    },
  );
  await page.evaluate(async () => {
    const text = document.body.textContent ?? '';
    await Promise.all([
      document.fonts.load('40px "Kagatsuku Ke", "Dela Gothic One"', text),
      document.fonts.load('26px "DotGothic16"', text),
    ]);
  });
  await page.waitForTimeout(300);
  const png = await page.screenshot();
  await page.close();
  return png;
};

const server = await preview({ preview: { port: PORT, strictPort: true } });
const browser = await chromium.launch({
  executablePath: process.env['CHROMIUM_PATH'] ?? chromium.executablePath(),
  // GPU のない環境でも WebGL を動かす
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const capture = async (card: Card): Promise<void> => {
  const output = path.join(PUBLIC, card.output);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, await compose(browser, await shoot(browser, card.pathname), card));
  console.log(`${card.output} を作った`);
};

try {
  // 何枚かずつ同時に撮る。WebGL を CPU で描くので、一度に開きすぎると遅くなる
  const queue = [...cards];
  const worker = async (): Promise<void> => {
    for (let card = queue.shift(); card !== undefined; card = queue.shift()) {
      await capture(card);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close((error) => (error ? reject(error) : resolve())));
}
