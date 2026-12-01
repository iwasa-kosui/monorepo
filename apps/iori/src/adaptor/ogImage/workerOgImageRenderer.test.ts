import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

import { renderWorkerOgImage } from './workerOgImageRenderer.ts';

// 119 番はかなを含むサブセット。漢字と英字は描画されないが、テストは PNG を返すことだけを確かめる。
const fontPath = createRequire(import.meta.url).resolve(
  '@fontsource/noto-sans-jp/files/noto-sans-jp-119-700-normal.woff',
);

describe('renderWorkerOgImage', () => {
  it('renders a Japanese title as a PNG', async () => {
    const font = await readFile(fontPath);
    const fontData = font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength) as ArrayBuffer;

    const png = await renderWorkerOgImage({
      title: 'Cloudflare Workers で OGP 画像を生成する',
      siteName: 'iori.example.invalid',
      fontData,
    });

    expect([...png.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  }, 30_000);
});
