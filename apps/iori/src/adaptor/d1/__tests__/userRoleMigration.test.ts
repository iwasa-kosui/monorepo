import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';

const migrationsDir = new URL('../../../../drizzle-d1/', import.meta.url);
const migrationFiles = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();
const targetIndex = migrationFiles.findIndex((name) => name.includes('user_role'));

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const migrate = (sqlite: DatabaseSync, files: readonly string[]) => {
  for (const file of files) sqlite.exec(readFileSync(new URL(file, migrationsDir), 'utf8'));
};

const setupBeforeMigration = () => {
  if (targetIndex < 0) throw new Error('user_role の migration が見つからない');
  const sqlite = new DatabaseSync(':memory:');
  databases.push(sqlite);
  migrate(sqlite, migrationFiles.slice(0, targetIndex));
  sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run('user-1', 'kosui');
  sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run('user-2', 'alice');
  sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run('user-3', 'iori');
  migrate(sqlite, [migrationFiles[targetIndex]!]);
  return sqlite;
};

describe('user_role migration', () => {
  it('既存の kosui を admin に、ほかのユーザーを member にする', () => {
    const sqlite = setupBeforeMigration();

    expect(sqlite.prepare('SELECT username, role FROM users ORDER BY userId').all()).toEqual([
      { username: 'kosui', role: 'admin' },
      { username: 'alice', role: 'member' },
      { username: 'iori', role: 'member' },
    ]);
  });

  it('migration の後に role を指定せず追加したユーザーは member になる', () => {
    const sqlite = setupBeforeMigration();

    sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run('user-4', 'bob');

    expect(sqlite.prepare('SELECT role FROM users WHERE username = ?').get('bob')).toEqual({ role: 'member' });
  });
});
