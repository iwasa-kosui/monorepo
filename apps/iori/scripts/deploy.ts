import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

import {
  baselineSql,
  decideD1Baseline,
  migrationCountSql,
  MIGRATIONS_TABLE,
  parseD1Rows,
  presentTablesSql,
  readInitialMigration,
} from './d1-baseline.ts';
import {
  loadIoriPlugins,
  PLUGIN_MIGRATIONS_DIRECTORY,
  PLUGIN_MIGRATIONS_TABLE,
  preparePluginMigrations,
} from './plugin-migrations.ts';
import type { WorkerConfig } from './worker-config-file.ts';
import { resolveWorkerConfigPaths, stripJsonc } from './worker-config-file.ts';

export type DeployEnvironment = {
  apiToken: string;
  accountId: string;
  workerName: string;
  origin: string;
  d1DatabaseName: string;
  d1DatabaseId: string | undefined;
  kvNamespaceId: string | undefined;
  kvNamespaceTitle: string | undefined;
  r2BucketName: string;
  r2EventArchiveBucketName: string;
  queueName: string;
  queueConsumer: boolean;
  deadLetterQueueName: string | undefined;
  requireExistingWorker: boolean;
  vapidSubject: string;
  defaultTimeZone: string;
  interestFeedUrl: string;
};

export type IdLookup = { ok: true; id: string } | { ok: false; error: string };

export type WranglerResult = { status: number; stdout: string };

type WranglerOptions = { capture?: boolean };

type RunWrangler = (args: readonly string[], options?: WranglerOptions) => WranglerResult;

type FetchImpl = (url: string, init: { headers: { Authorization: string } }) => Promise<{
  status: number;
  json: () => Promise<unknown>;
}>;

type D1Migrations = { dir: string; table: string };

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const templatePath = join(appRoot, 'workers/iori/wrangler.deploy.template.jsonc');
const generatedDirectory = join(appRoot, 'workers/iori/.generated');

const REQUIRED_VARIABLES = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
  'IORI_WORKER_NAME',
  'ORIGIN',
  'IORI_D1_DATABASE_NAME',
  'IORI_R2_BUCKET_NAME',
  'IORI_R2_EVENT_ARCHIVE_BUCKET_NAME',
  'IORI_QUEUE_NAME',
  'VAPID_SUBJECT',
  'DEFAULT_TIME_ZONE',
];

const CONSUMER_SETTINGS = { max_batch_size: 1, max_batch_timeout: 1, max_retries: 3, retry_delay: 30 };

const isBlank = (value: string | undefined): boolean => value === undefined || value.trim().length === 0;

const isTimeZone = (value: string | undefined): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const isHttpsUrl = (value: string): boolean => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

const isOrigin = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
  }
};

export const parseDeployEnvironment = (
  env: Record<string, string | undefined>,
): { ok: true; value: DeployEnvironment } | { ok: false; errors: string[] } => {
  const errors: string[] = [];
  const missing = REQUIRED_VARIABLES.filter((name) => isBlank(env[name]));
  if (isBlank(env.IORI_KV_NAMESPACE_ID) && isBlank(env.IORI_KV_NAMESPACE_TITLE)) {
    missing.push('IORI_KV_NAMESPACE_ID or IORI_KV_NAMESPACE_TITLE');
  }
  if (missing.length > 0) errors.push(`Missing environment variables: ${missing.join(', ')}`);
  if (!missing.includes('DEFAULT_TIME_ZONE') && !isTimeZone(env.DEFAULT_TIME_ZONE)) {
    errors.push('DEFAULT_TIME_ZONE must be an IANA time zone name such as Asia/Tokyo.');
  }
  if (!missing.includes('ORIGIN') && !isOrigin(env.ORIGIN ?? '')) {
    errors.push('ORIGIN must be an https origin without a path or a trailing slash.');
  }
  if (!isBlank(env.IORI_INTEREST_FEED_URL) && !isHttpsUrl(env.IORI_INTEREST_FEED_URL!.trim())) {
    errors.push('IORI_INTEREST_FEED_URL must be an https URL.');
  }
  if (errors.length > 0) return { ok: false, errors };
  const required = env as Record<string, string>;
  return {
    ok: true,
    value: {
      apiToken: required.CLOUDFLARE_API_TOKEN,
      accountId: required.CLOUDFLARE_ACCOUNT_ID,
      workerName: required.IORI_WORKER_NAME,
      origin: required.ORIGIN,
      d1DatabaseName: required.IORI_D1_DATABASE_NAME,
      d1DatabaseId: isBlank(env.IORI_D1_DATABASE_ID) ? undefined : env.IORI_D1_DATABASE_ID,
      kvNamespaceId: isBlank(env.IORI_KV_NAMESPACE_ID) ? undefined : env.IORI_KV_NAMESPACE_ID,
      kvNamespaceTitle: isBlank(env.IORI_KV_NAMESPACE_TITLE) ? undefined : env.IORI_KV_NAMESPACE_TITLE,
      r2BucketName: required.IORI_R2_BUCKET_NAME,
      r2EventArchiveBucketName: required.IORI_R2_EVENT_ARCHIVE_BUCKET_NAME,
      queueName: required.IORI_QUEUE_NAME,
      queueConsumer: env.IORI_QUEUE_CONSUMER !== 'false',
      deadLetterQueueName: isBlank(env.IORI_DLQ_NAME) ? undefined : env.IORI_DLQ_NAME,
      requireExistingWorker: env.IORI_REQUIRE_EXISTING_WORKER === 'true',
      vapidSubject: required.VAPID_SUBJECT,
      defaultTimeZone: required.DEFAULT_TIME_ZONE,
      interestFeedUrl: env.IORI_INTEREST_FEED_URL?.trim() ?? '',
    },
  };
};

const findOne = (
  { listing, nameKey, idKey, name, kind }: {
    listing: string;
    nameKey: string;
    idKey: string;
    name: string | undefined;
    kind: string;
  },
): IdLookup => {
  let entries: unknown;
  try {
    entries = JSON.parse(listing);
  } catch {
    return { ok: false, error: `The ${kind} list from wrangler is not valid JSON.` };
  }
  if (!Array.isArray(entries)) return { ok: false, error: `The ${kind} list from wrangler is not an array.` };
  const matches = entries.filter((entry) => entry?.[nameKey] === name);
  if (matches.length !== 1) {
    return { ok: false, error: `Expected exactly one ${kind} named "${name}", but found ${matches.length}.` };
  }
  const id = matches[0][idKey];
  if (typeof id !== 'string' || id.length === 0) {
    return { ok: false, error: `The ${kind} named "${name}" has no ${idKey} in the wrangler list.` };
  }
  return { ok: true, id };
};

export const findD1DatabaseId = (listing: string, name: string): IdLookup =>
  findOne({ listing, nameKey: 'name', idKey: 'uuid', name, kind: 'D1 database' });

export const findKvNamespaceId = (listing: string, title: string | undefined): IdLookup =>
  findOne({ listing, nameKey: 'title', idKey: 'id', name: title, kind: 'KV namespace' });

const checkR2Bucket = async (
  { fetchImpl, accountId, apiToken, name }: {
    fetchImpl: FetchImpl;
    accountId: string;
    apiToken: string;
    name: string;
  },
): Promise<{ state: 'exists' | 'missing' } | { state: 'unknown'; reason: string }> => {
  let response: Awaited<ReturnType<FetchImpl>>;
  try {
    response = await fetchImpl(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${encodeURIComponent(name)}`,
      { headers: { Authorization: `Bearer ${apiToken}` } },
    );
  } catch (error) {
    return { state: 'unknown', reason: error instanceof Error ? error.message : String(error) };
  }
  if (response.status === 404) return { state: 'missing' };
  if (response.status !== 200) return { state: 'unknown', reason: `HTTP ${response.status}` };
  try {
    const body = (await response.json()) as { success?: unknown } | null | undefined;
    if (body?.success === true) return { state: 'exists' };
  } catch {
    return { state: 'unknown', reason: 'HTTP 200 with a body that is not JSON' };
  }
  return { state: 'unknown', reason: 'HTTP 200 with success other than true' };
};

const isQueueInfoFor = (output: string, name: string): boolean =>
  [...stripVTControlCharacters(output).matchAll(/^\W*Queue Name:\s+(\S+)\s*$/gm)].some((match) => match[1] === name);

const isNonEmptyArray = (text: string): boolean => {
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
};

const replaceTokens = (node: unknown, values: Record<string, string>): unknown => {
  if (typeof node === 'string') {
    const match = /^__([A-Z0-9_]+)__$/.exec(node);
    if (match === null) return node;
    if (!Object.hasOwn(values, node)) throw new Error(`Unknown token ${node} in the Worker config template.`);
    return values[node];
  }
  if (Array.isArray(node)) return node.map((item) => replaceTokens(item, values));
  if (node !== null && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, replaceTokens(value, values)]));
  }
  return node;
};

export const renderDeployConfig = (
  { template, environment, ids, baseDirectory, d1Migrations }: {
    template: string;
    environment: DeployEnvironment;
    ids: { d1DatabaseId: string; kvNamespaceId: string };
    baseDirectory: string;
    d1Migrations?: D1Migrations;
  },
): WorkerConfig => {
  const values = {
    __WORKER_NAME__: environment.workerName,
    __ACCOUNT_ID__: environment.accountId,
    __D1_DATABASE_NAME__: environment.d1DatabaseName,
    __D1_DATABASE_ID__: ids.d1DatabaseId,
    __KV_NAMESPACE_ID__: ids.kvNamespaceId,
    __R2_BUCKET_NAME__: environment.r2BucketName,
    __R2_EVENT_ARCHIVE_BUCKET_NAME__: environment.r2EventArchiveBucketName,
    __QUEUE_NAME__: environment.queueName,
    __ORIGIN__: environment.origin,
    __DEFAULT_TIME_ZONE__: environment.defaultTimeZone,
    __IORI_INTEREST_FEED_URL__: environment.interestFeedUrl,
    __VAPID_SUBJECT__: environment.vapidSubject,
  };
  const config = replaceTokens(JSON.parse(stripJsonc(template)), values) as WorkerConfig;
  delete config.$schema;
  const resolved = resolveWorkerConfigPaths(config, { baseDirectory, d1Migrations });
  if (!environment.queueConsumer) return resolved;
  return {
    ...resolved,
    queues: {
      ...resolved.queues,
      consumers: [{
        queue: environment.queueName,
        ...CONSUMER_SETTINGS,
        ...(environment.deadLetterQueueName === undefined
          ? {}
          : { dead_letter_queue: environment.deadLetterQueueName }),
      }],
    },
  };
};

export const runWrangler = (args: readonly string[], { capture = false }: WranglerOptions = {}): WranglerResult => {
  const result = spawnSync('pnpm', ['exec', 'wrangler', ...args], {
    cwd: appRoot,
    shell: false,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  return { status: result.status ?? 1, stdout: result.stdout ?? '' };
};

export const deploy = async ({
  env = process.env,
  run = runWrangler,
  fetchImpl = fetch,
  loadPlugins = loadIoriPlugins,
  pluginMigrationsDirectory = PLUGIN_MIGRATIONS_DIRECTORY,
  outputDirectory = generatedDirectory,
  template = readFileSync(templatePath, 'utf8'),
  baseDirectory = dirname(templatePath),
}: {
  env?: Record<string, string | undefined>;
  run?: RunWrangler;
  fetchImpl?: FetchImpl;
  loadPlugins?: () => Promise<readonly { readonly id: string; readonly migrations?: string }[]>;
  pluginMigrationsDirectory?: string;
  outputDirectory?: string;
  template?: string;
  baseDirectory?: string;
} = {}): Promise<void> => {
  const parsed = parseDeployEnvironment(env);
  if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
  const environment = parsed.value;

  const wrangler = (args: readonly string[], label: string, options?: WranglerOptions): string => {
    const result = run(args, options);
    if (result.status !== 0) throw new Error(`${label} failed (exit status ${result.status}).`);
    return result.stdout;
  };
  const resolveId = (
    id: string | undefined,
    args: readonly string[],
    label: string,
    find: (listing: string) => IdLookup,
  ): string => {
    if (id !== undefined) return id;
    const found = find(wrangler(args, label, { capture: true }));
    if (!found.ok) throw new Error(found.error);
    return found.id;
  };
  const ids = {
    d1DatabaseId: resolveId(
      environment.d1DatabaseId,
      ['d1', 'list', '--json'],
      'Listing D1 databases',
      (listing) => findD1DatabaseId(listing, environment.d1DatabaseName),
    ),
    kvNamespaceId: resolveId(
      environment.kvNamespaceId,
      ['kv', 'namespace', 'list'],
      'Listing KV namespaces',
      (listing) => findKvNamespaceId(listing, environment.kvNamespaceTitle),
    ),
  };

  if (environment.requireExistingWorker) {
    const result = run(['deployments', 'list', '--name', environment.workerName, '--json'], { capture: true });
    if (result.status !== 0 || !isNonEmptyArray(result.stdout)) {
      throw new Error(
        `The Worker "${environment.workerName}" does not exist or has no deployment. Check IORI_WORKER_NAME.`,
      );
    }
  }

  const missing: string[] = [];
  const unverified: string[] = [];
  for (const name of [environment.r2BucketName, environment.r2EventArchiveBucketName]) {
    const result = await checkR2Bucket({
      fetchImpl,
      accountId: environment.accountId,
      apiToken: environment.apiToken,
      name,
    });
    if (result.state === 'missing') missing.push(`R2 bucket "${name}"`);
    if (result.state === 'unknown') unverified.push(`R2 bucket "${name}" (${result.reason})`);
  }
  const queueNames = [environment.queueName];
  if (environment.deadLetterQueueName !== undefined) queueNames.push(environment.deadLetterQueueName);
  for (const name of queueNames) {
    const result = run(['queues', 'info', name], { capture: true });
    if (result.status !== 0 || !isQueueInfoFor(result.stdout, name)) missing.push(`Queue "${name}"`);
  }
  const problems = [];
  if (missing.length > 0) {
    problems.push(`These Cloudflare resources do not exist, and deploy does not create them: ${missing.join(', ')}.`);
  }
  if (unverified.length > 0) {
    problems.push(`These Cloudflare resources could not be checked: ${unverified.join(', ')}.`);
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));

  mkdirSync(outputDirectory, { recursive: true });
  const writeConfig = (name: string, d1Migrations?: D1Migrations): string => {
    const path = join(outputDirectory, name);
    const config = renderDeployConfig({ template, environment, ids, baseDirectory, d1Migrations });
    writeFileSync(path, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
    return path;
  };
  const configPath = writeConfig('wrangler.deploy.jsonc');

  const prepared = preparePluginMigrations({ plugins: await loadPlugins(), outDir: pluginMigrationsDirectory });
  if (!prepared.ok) throw new Error(`Plugin migration is invalid.\n${prepared.errors.join('\n')}`);

  const initial = await readInitialMigration();
  if (initial === undefined) throw new Error('D1 baseline mismatch: the initial migration cannot be read.');
  const readRows = (sql: string, label: string) =>
    parseD1Rows(wrangler(
      ['d1', 'execute', 'DB', '--remote', '--config', configPath, '--json', '--command', sql],
      label,
      { capture: true },
    ));
  const mismatch = () => new Error('D1 baseline mismatch: the database does not match the initial migration.');
  const tableRows = readRows(presentTablesSql(initial.tables), 'Reading D1 tables');
  if (tableRows === undefined || !tableRows.every((row) => typeof row?.name === 'string')) throw mismatch();
  const presentTables = tableRows.map((row) => row.name);
  let migrationRows: number | undefined;
  if (presentTables.includes(MIGRATIONS_TABLE)) {
    const countRows = readRows(migrationCountSql, 'Counting D1 migrations');
    const count = countRows?.length === 1 ? countRows[0]?.count : undefined;
    if (count === undefined || !Number.isSafeInteger(count) || count < 0) throw mismatch();
    migrationRows = count;
  }
  const decision = decideD1Baseline({ initialTables: initial.tables, presentTables, migrationRows });
  if (decision === 'mismatch') throw mismatch();
  if (decision === 'baseline') {
    wrangler(
      ['d1', 'execute', 'DB', '--remote', '--config', configPath, '--command', baselineSql(initial.name)],
      'Writing the D1 baseline',
    );
  }
  wrangler(['d1', 'migrations', 'apply', 'DB', '--remote', '--config', configPath], 'D1 migration');

  if (prepared.count > 0) {
    const pluginConfigPath = writeConfig('wrangler.deploy.plugin-migrations.jsonc', {
      dir: prepared.directory,
      table: PLUGIN_MIGRATIONS_TABLE,
    });
    wrangler(['d1', 'migrations', 'apply', 'DB', '--remote', '--config', pluginConfigPath], 'Plugin D1 migration');
  }

  wrangler(
    [
      'deploy',
      '--config',
      configPath,
      '--minify',
      '--experimental-provision=false',
      '--experimental-auto-create=false',
    ],
    'wrangler deploy',
  );
};

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    await deploy();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
