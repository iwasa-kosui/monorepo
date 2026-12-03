import { PLUGIN_ID_PATTERN, pluginTablePrefix } from '@iwasa-kosui/iori-plugin-api';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createLocalWorkerConfig } from './worker-config-file.ts';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const PLUGIN_MIGRATIONS_DIRECTORY = resolve(appRoot, 'workers/iori/.generated/plugin-migrations');
export const PLUGIN_MIGRATIONS_TABLE = 'plugin_d1_migrations';

export type PluginMigration = { pluginId: string; name: string; sql: string };

export type PluginMigrationsPlugin = { readonly id: string; readonly migrations?: string };

type Statement = { text: string; masked: string };

type SplitResult = { statements: Statement[]; error?: undefined } | { error: string; statements?: undefined };

const FILE_NAME_PATTERN = /^(\d{4})_([a-z0-9_]+)\.sql$/;
const BREAKPOINT = '--> statement-breakpoint';
const IDENTIFIER = String.raw`(?:\`[^\`]+\`|"[^"]+"|\[[^\]]+\]|[A-Za-z_][A-Za-z0-9_$]*(?![\w$]))(?!\s*\.)`;
const BEFORE_IDENTIFIER = String.raw`(?:\s+|(?=[\`"\[]))`;
const AFTER_IDENTIFIER = String.raw`(?:\s+|(?<=[\`"\]]))`;
const IF_NOT_EXISTS = String.raw`(?:IF\s+NOT\s+EXISTS${BEFORE_IDENTIFIER})?`;
const IF_EXISTS = String.raw`(?:IF\s+EXISTS${BEFORE_IDENTIFIER})?`;

const statementRules = [
  new RegExp(String.raw`^CREATE\s+TABLE${BEFORE_IDENTIFIER}${IF_NOT_EXISTS}(${IDENTIFIER})`, 'i'),
  new RegExp(
    String
      .raw`^CREATE\s+(?:UNIQUE\s+)?INDEX${BEFORE_IDENTIFIER}${IF_NOT_EXISTS}(${IDENTIFIER})${AFTER_IDENTIFIER}ON${BEFORE_IDENTIFIER}(${IDENTIFIER})`,
    'i',
  ),
  new RegExp(String.raw`^ALTER\s+TABLE${BEFORE_IDENTIFIER}(${IDENTIFIER})`, 'i'),
  new RegExp(String.raw`^DROP\s+(?:TABLE|INDEX)${BEFORE_IDENTIFIER}${IF_EXISTS}(${IDENTIFIER})`, 'i'),
  new RegExp(String.raw`^INSERT\s+INTO${BEFORE_IDENTIFIER}(${IDENTIFIER})`, 'i'),
  new RegExp(String.raw`^UPDATE${BEFORE_IDENTIFIER}(${IDENTIFIER})`, 'i'),
  new RegExp(String.raw`^DELETE\s+FROM${BEFORE_IDENTIFIER}(${IDENTIFIER})`, 'i'),
];
const renameRule = new RegExp(
  String
    .raw`^ALTER\s+TABLE${BEFORE_IDENTIFIER}${IDENTIFIER}${AFTER_IDENTIFIER}RENAME\s+TO${BEFORE_IDENTIFIER}(${IDENTIFIER})`,
  'i',
);
const referenceKeyword = /\bREFERENCES\b/gi;
const referenceRule = new RegExp(String.raw`\bREFERENCES${BEFORE_IDENTIFIER}(${IDENTIFIER})`, 'gi');

const identifierName = (token: string) => /^[`"[]/.test(token) ? token.slice(1, -1) : token;

const closingOf = (opener: string) => (opener === '[' ? ']' : opener);

const splitStatements = (sql: string): SplitResult => {
  const statements: Statement[] = [];
  let text = '';
  let masked = '';
  const flush = () => {
    if (text.trim().length > 0) statements.push({ text: text.trim(), masked: masked.trim() });
    text = '';
    masked = '';
  };
  let index = 0;
  while (index < sql.length) {
    const char = sql[index];
    if (char === '\'' || char === '"' || char === '`' || char === '[') {
      const closing = closingOf(char);
      let end = index + 1;
      for (;;) {
        end = sql.indexOf(closing, end);
        if (end === -1) return { error: 'a quoted string or identifier is not closed' };
        if (closing !== ']' && sql[end + 1] === closing) {
          end += 2;
          continue;
        }
        break;
      }
      const quoted = sql.slice(index, end + 1);
      text += quoted;
      masked += char === '\'' ? '\'\'' : quoted;
      index = end + 1;
    } else if (sql.startsWith(BREAKPOINT, index)) {
      flush();
      index += BREAKPOINT.length;
    } else if (char === '-' && sql[index + 1] === '-') {
      while (index < sql.length && sql[index] !== '\n' && sql[index] !== '\r') index += 1;
      text += ' ';
      masked += ' ';
    } else if (char === '/' && sql[index + 1] === '*') {
      const close = sql.indexOf('*/', index + 2);
      if (close === -1) return { error: 'a block comment is not closed' };
      index = close + 2;
      text += ' ';
      masked += ' ';
    } else if (char === ';') {
      flush();
      index += 1;
    } else {
      text += char;
      masked += char;
      index += 1;
    }
  }
  flush();
  return { statements };
};

export const splitPluginMigrationStatements = (sql: string): string[] =>
  splitStatements(sql).statements?.map((statement) => statement.text) ?? [sql];

const summarize = (statement: string) => statement.replace(/\s+/g, ' ').slice(0, 60);

const checkStatement = (statement: Statement, prefix: string): string | undefined => {
  const rule = statementRules.find((candidate) => candidate.test(statement.masked));
  if (rule === undefined) return `statement is not allowed: ${summarize(statement.masked)}`;
  const match = rule.exec(statement.masked);
  const names = match!.slice(1).map(identifierName);
  if (/^ALTER\s/i.test(statement.masked) && /\bRENAME\s+TO\b/i.test(statement.masked)) {
    const renamed = renameRule.exec(statement.masked);
    if (renamed === null) return `statement is not allowed: ${summarize(statement.masked)}`;
    names.push(identifierName(renamed[1]));
  }
  const references = [...statement.masked.matchAll(referenceRule)];
  if (references.length !== (statement.masked.match(referenceKeyword) ?? []).length) {
    return `a REFERENCES target cannot be read: ${summarize(statement.masked)}`;
  }
  for (const reference of references) names.push(identifierName(reference[1]));
  const outside = names.find((name) => !name.toLowerCase().startsWith(prefix));
  if (outside !== undefined) return `"${outside}" is outside the table prefix "${prefix}"`;
  return undefined;
};

const checkSql = (sql: string, prefix: string): string[] => {
  const split = splitStatements(sql);
  if (split.error !== undefined) return [split.error];
  const reasons: string[] = [];
  for (const statement of split.statements) {
    const reason = checkStatement(statement, prefix);
    if (reason !== undefined) reasons.push(reason);
  }
  return reasons;
};

const readPluginDirectory = (directory: string): string[] | undefined => {
  try {
    return readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch {
    return undefined;
  }
};

export const collectPluginMigrations = (
  { plugins, baseDir }: { plugins: readonly PluginMigrationsPlugin[]; baseDir: string },
): { ok: true; migrations: PluginMigration[] } | { ok: false; errors: string[] } => {
  const errors: string[] = [];
  const migrations: PluginMigration[] = [];
  for (const plugin of plugins) {
    if (plugin.migrations === undefined) continue;
    if (!PLUGIN_ID_PATTERN.test(plugin.id)) {
      errors.push(`plugin "${plugin.id}": the id is not valid, so its migrations are not read`);
      continue;
    }
    const prefix = pluginTablePrefix(plugin.id);
    const directory = resolve(baseDir, plugin.migrations);
    const names = readPluginDirectory(directory);
    if (names === undefined) {
      errors.push(`plugin "${plugin.id}": the migrations directory "${directory}" cannot be read`);
      continue;
    }
    for (const file of names.filter((name) => name.endsWith('.sql')).sort()) {
      const match = FILE_NAME_PATTERN.exec(file);
      if (match === null) {
        errors.push(
          `plugin "${plugin.id}": ${file}: the file name must match ${FILE_NAME_PATTERN} (four digits, an underscore, lowercase letters, digits and underscores)`,
        );
        continue;
      }
      const sql = readFileSync(join(directory, file), 'utf8');
      const reasons = checkSql(sql, prefix);
      for (const reason of reasons) errors.push(`plugin "${plugin.id}": ${file}: ${reason}`);
      if (reasons.length > 0) continue;
      migrations.push({
        pluginId: plugin.id,
        name: `${match[1]}_${plugin.id.replaceAll('-', '_')}__${match[2]}.sql`,
        sql,
      });
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, migrations: migrations.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) };
};

export const writePluginMigrations = (outDir: string, migrations: readonly PluginMigration[]): void => {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const migration of migrations) writeFileSync(join(outDir, migration.name), migration.sql);
};

export const loadIoriPlugins = async (): Promise<readonly PluginMigrationsPlugin[]> =>
  (await import('../iori.config.ts')).default.plugins;

export const preparePluginMigrations = ({
  plugins,
  baseDir = appRoot,
  outDir = PLUGIN_MIGRATIONS_DIRECTORY,
}: {
  plugins: readonly PluginMigrationsPlugin[];
  baseDir?: string;
  outDir?: string;
}): { ok: true; count: number; directory: string } | { ok: false; errors: string[] } => {
  const collected = collectPluginMigrations({ plugins, baseDir });
  if (!collected.ok) return collected;
  writePluginMigrations(outDir, collected.migrations);
  return { ok: true, count: collected.migrations.length, directory: outDir };
};

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const prepared = preparePluginMigrations({ plugins: await loadIoriPlugins() });
  if (!prepared.ok) {
    for (const error of prepared.errors) console.error(error);
    process.exit(1);
  }
  console.log(`Wrote ${prepared.count} plugin migration file(s) to ${prepared.directory}`);
  if (process.argv.includes('--local') && prepared.count > 0) {
    const config = await createLocalWorkerConfig({
      d1Migrations: { dir: prepared.directory, table: PLUGIN_MIGRATIONS_TABLE },
    });
    try {
      const result = spawnSync('pnpm', [
        'exec',
        'wrangler',
        'd1',
        'migrations',
        'apply',
        'iori-local',
        '--local',
        '--config',
        config.path,
        '--persist-to',
        join(appRoot, 'workers/iori/.wrangler/state'),
      ], { stdio: 'inherit', shell: false });
      if (result.status !== 0) process.exitCode = result.status ?? 1;
    } finally {
      await config.cleanup();
    }
  }
}
