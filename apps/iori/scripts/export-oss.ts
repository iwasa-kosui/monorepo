import { execFileSync } from 'node:child_process';
import { chmod, copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { findOutputDirectoryError, planOssExport } from './ossExport.ts';

/**
 * 公開リポジトリ（iwasa-kosui/iori）の作業ツリーを組み立てる。
 *
 *   node scripts/export-oss.ts --out <公開リポジトリの checkout>
 *
 * 出力先の .git 以外を消してから、monorepo の追跡ファイルを写し、
 * pnpm-lock.yaml から公開しないパッケージの分を取り除く。
 */

const { values } = parseArgs({ options: { out: { type: 'string' } } });
if (values.out === undefined || values.out === '') {
  console.error('Usage: node scripts/export-oss.ts --out <directory>');
  process.exit(1);
}

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(appRoot, '..', '..');
const outputDirectory = resolve(values.out);

const outputError = findOutputDirectoryError({ repositoryRoot, outputDirectory });
if (outputError !== undefined) {
  console.error(outputError);
  process.exit(1);
}

const trackedFiles = execFileSync('git', ['ls-files'], { cwd: repositoryRoot, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

const plan = planOssExport({ trackedFiles });
if (!plan.ok) {
  console.error(plan.errors.join('\n'));
  process.exit(1);
}

await mkdir(outputDirectory, { recursive: true });
for (const entry of await readdir(outputDirectory)) {
  if (entry !== '.git') {
    await rm(resolve(outputDirectory, entry), { recursive: true, force: true });
  }
}

for (const { from, to } of plan.copies) {
  const source = resolve(repositoryRoot, from);
  const destination = resolve(outputDirectory, to);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
  await chmod(destination, (await stat(source)).mode);
}

// monorepo の lockfile には公開しないパッケージも載っている。
// 解決済みの版は保ったまま、公開リポジトリのワークスペースに無い分を取り除く。
execFileSync('pnpm', ['install', '--lockfile-only', '--ignore-scripts'], {
  cwd: outputDirectory,
  stdio: 'inherit',
});

console.log(`Exported ${plan.copies.length} files to ${outputDirectory}`);
