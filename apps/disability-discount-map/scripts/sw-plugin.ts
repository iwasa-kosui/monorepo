import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Plugin, type Rolldown } from 'vite';

import { precacheFiles } from '../src/pwa/cache-policy.ts';

const SW_FILE = 'sw.js';
const SW_ENTRY = fileURLToPath(new URL('../src/pwa/sw.ts', import.meta.url));

/** Service Worker は画面と JS を分け合えない（読み込むファイルが 1 つでないといけない）ので、別にビルドする */
const buildServiceWorker = async (): Promise<string> => {
  const result = await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      write: false,
      emptyOutDir: false,
      minify: true,
      lib: { entry: SW_ENTRY, formats: ['iife'], name: 'sw', fileName: () => SW_FILE },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as ReadonlyArray<Rolldown.RolldownOutput>;
  const chunk = outputs.flatMap((o) => o.output).find((o) => o.type === 'chunk' && o.fileName === SW_FILE);
  if (chunk?.type !== 'chunk') throw new Error(`${SW_FILE} was not built`);
  return chunk.code;
};

/** 版は手元に置くファイルの名前と中身から作る。何か変われば新しい Service Worker になる */
const versionOf = (
  precache: ReadonlyArray<string>,
  contentOf: (fileName: string) => string | Uint8Array | undefined,
): string => {
  const hash = createHash('sha256');
  for (const name of precache) {
    hash.update(name);
    const content = contentOf(name === '/' ? 'index.html' : name.slice(1));
    if (content !== undefined) hash.update(content);
  }
  return hash.digest('hex').slice(0, 16);
};

/**
 * Service Worker（src/pwa/sw.ts）を dist/sw.js に書き出す。
 * 手元に置くファイルの一覧と版は、ビルドの出力が決まってから埋める。
 */
export const swPlugin = (): Plugin => {
  let publicDir = '';
  return {
    name: 'disability-discount-map-sw',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle: {
      order: 'post',
      async handler(_options, bundle) {
        const code = await buildServiceWorker();
        if (!code.includes('__PRECACHE__') || !code.includes('__VERSION__')) {
          throw new Error(`${SW_FILE} has no placeholders`);
        }
        // public のファイル（アイコンや manifest）はバンドルに入らないので、別に数える
        const publicFiles = publicDir ? readdirSync(publicDir) : [];
        const precache = precacheFiles([...Object.keys(bundle), ...publicFiles]);
        const contentOf = (fileName: string) => {
          const file = bundle[fileName];
          if (file) return file.type === 'chunk' ? file.code : file.source;
          return publicFiles.includes(fileName) ? readFileSync(join(publicDir, fileName)) : undefined;
        };
        const source = code
          .replaceAll('__PRECACHE__', JSON.stringify(precache))
          .replaceAll('__VERSION__', JSON.stringify(versionOf(precache, contentOf)));
        this.emitFile({ type: 'asset', fileName: SW_FILE, source });
      },
    },
  };
};
