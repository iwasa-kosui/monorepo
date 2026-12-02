import { readdir, readFile } from 'node:fs/promises';

export const MIGRATIONS_TABLE = 'd1_migrations';
const initialMigrationDirectory = new URL('../drizzle-d1/', import.meta.url);
export const parseInitialMigrationTables = (sql) =>
  [...sql.matchAll(/CREATE TABLE `([A-Za-z0-9_]+)`/g)].map((match) => match[1]);
export const readInitialMigration = async () => {
  const names = (await readdir(initialMigrationDirectory)).filter((name) => /^0000.*\.sql$/.test(name));
  if (names.length !== 1 || !/^[A-Za-z0-9_.-]+$/.test(names[0])) return undefined;
  const tables = parseInitialMigrationTables(await readFile(new URL(names[0], initialMigrationDirectory), 'utf8'));
  return tables.length === 0 ? undefined : { name: names[0], tables };
};
const quoted = (names) => names.map((name) => `'${name}'`).join(', ');
export const presentTablesSql = (tables) =>
  `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${quoted([MIGRATIONS_TABLE, ...tables])})`;
export const migrationCountSql = `SELECT COUNT(*) AS count FROM ${MIGRATIONS_TABLE}`;
export const baselineSql = (name) =>
  `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE}(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO ${MIGRATIONS_TABLE} (name) VALUES ('${name}');`;
export const parseD1Rows = (stdout) => {
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    return undefined;
  }
  return Array.isArray(parsed) && parsed.length === 1 && parsed[0]?.success === true && Array.isArray(parsed[0].results)
    ? parsed[0].results
    : undefined;
};
export const decideD1Baseline = ({ initialTables, presentTables, migrationRows }) => {
  if (migrationRows !== undefined && migrationRows > 0) return 'apply';
  const existing = initialTables.filter((table) => presentTables.includes(table)).length;
  if (existing === 0) return 'apply';
  return existing === initialTables.length ? 'baseline' : 'mismatch';
};
