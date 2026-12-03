import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workerDirectory = join(appRoot, 'workers/iori');
const localConfigPath = join(workerDirectory, 'wrangler.local.jsonc');

export type WorkerConfig = {
  main: string;
  alias?: Record<string, string>;
  assets?: { directory: string; [key: string]: unknown };
  vars: Record<string, string>;
  d1_databases: { database_id: string; migrations_dir: string; migrations_table?: string; [key: string]: unknown }[];
  kv_namespaces: { binding: string; id: string }[];
  queues: {
    producers?: unknown[];
    consumers?: { queue: string; dead_letter_queue?: string; [key: string]: unknown }[];
  };
  routes?: unknown;
  [key: string]: unknown;
};

type D1Migrations = { dir: string; table: string };

export const stripJsonc = (source: string): string => {
  let output = '';
  let lastCommaIndex = -1;
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (char === '"') {
      let end = index + 1;
      while (end < source.length && source[end] !== '"') end += source[end] === '\\' ? 2 : 1;
      output += source.slice(index, end + 1);
      index = end + 1;
    } else if (char === '/' && next === '/') {
      while (index < source.length && source[index] !== '\n' && source[index] !== '\r') index += 1;
    } else if (char === '/' && next === '*') {
      const close = source.indexOf('*/', index + 2);
      if (close === -1) {
        output += source.slice(index);
        break;
      }
      index = close + 2;
    } else {
      if (char === ',') lastCommaIndex = output.length;
      if ((char === '}' || char === ']') && lastCommaIndex !== -1 && output.slice(lastCommaIndex + 1).trim() === '') {
        output = output.slice(0, lastCommaIndex) + output.slice(lastCommaIndex + 1);
        lastCommaIndex = -1;
      }
      output += char;
      index += 1;
    }
  }
  return output;
};

const resolveFromDirectory = <T extends string | undefined>(baseDirectory: string, path: T): T =>
  (path === undefined || isAbsolute(path) ? path : join(baseDirectory, path)) as T;

export const resolveWorkerConfigPaths = (
  config: WorkerConfig,
  { baseDirectory, d1Migrations }: { baseDirectory: string; d1Migrations?: D1Migrations },
): WorkerConfig => ({
  ...config,
  main: resolveFromDirectory(baseDirectory, config.main),
  alias: config.alias === undefined
    ? undefined
    : Object.fromEntries(
      Object.entries(config.alias).map(([name, path]) => [name, resolveFromDirectory(baseDirectory, path)]),
    ),
  assets: config.assets === undefined
    ? undefined
    : { ...config.assets, directory: resolveFromDirectory(baseDirectory, config.assets.directory) },
  d1_databases: config.d1_databases?.map((database) => ({
    ...database,
    migrations_dir: resolveFromDirectory(baseDirectory, d1Migrations?.dir ?? database.migrations_dir),
    migrations_table: d1Migrations?.table ?? database.migrations_table,
  })),
});

export const createLocalWorkerConfig = async (
  { d1Migrations }: { d1Migrations?: D1Migrations } = {},
): Promise<{ path: string; cleanup: () => Promise<void> }> => {
  const directory = await mkdtemp(join(tmpdir(), 'iori-wrangler-'));
  const path = join(directory, 'wrangler.jsonc');
  const config = resolveWorkerConfigPaths(JSON.parse(stripJsonc(await readFile(localConfigPath, 'utf8'))), {
    baseDirectory: workerDirectory,
    d1Migrations,
  });
  await writeFile(path, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
  return { path, cleanup: () => rm(directory, { recursive: true, force: true }) };
};
