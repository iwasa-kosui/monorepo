import { pluginTablePrefix } from '@iwasa-kosui/iori-plugin-api';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  collectPluginMigrations,
  splitPluginMigrationStatements,
  writePluginMigrations,
} from '../plugin-migrations.mjs';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'plugin-migrations-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const writePluginFiles = (directory: string, files: Record<string, string>) => {
  mkdirSync(join(root, directory), { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(root, directory, name), content);
};

const collect = (...plugins: { id: string; migrations?: string }[]) =>
  collectPluginMigrations({ plugins, baseDir: root });

const errorsOf = (...plugins: { id: string; migrations?: string }[]): string[] => {
  const collected = collect(...plugins);
  return collected.ok ? [] : collected.errors;
};

const sample = pluginTablePrefix('sample');
const createItems = `CREATE TABLE ${sample}items (id TEXT PRIMARY KEY, title TEXT NOT NULL);`;

describe('collectPluginMigrations', () => {
  it('移行ファイルを集め、id を含む生成名を、生成名の辞書順に並べる', () => {
    writePluginFiles('sample', {
      '0002_add_index.sql': `CREATE INDEX ${sample}items_title ON ${sample}items (title);`,
      '0001_create_items.sql': createItems,
    });
    writePluginFiles('feed-reader', {
      '0001_create_feeds.sql': `CREATE TABLE ${pluginTablePrefix('feed-reader')}feeds (id TEXT PRIMARY KEY);`,
    });

    const collected = collect({ id: 'sample', migrations: './sample' }, {
      id: 'feed-reader',
      migrations: './feed-reader',
    });

    expect(collected.ok && collected.migrations.map(({ pluginId, name }) => [pluginId, name])).toEqual([
      ['feed-reader', '0001_feed_reader__create_feeds.sql'],
      ['sample', '0001_sample__create_items.sql'],
      ['sample', '0002_sample__add_index.sql'],
    ]);
  });

  it('生成名と SQL は、プラグインの並び順に依存しない', () => {
    writePluginFiles('a', { '0001_init.sql': `CREATE TABLE ${pluginTablePrefix('a')}t (id TEXT);` });
    writePluginFiles('b', { '0001_init.sql': `CREATE TABLE ${pluginTablePrefix('b')}t (id TEXT);` });
    const a = { id: 'a', migrations: './a' };
    const b = { id: 'b', migrations: './b' };

    expect(collect(a, b)).toEqual(collect(b, a));
  });

  it('絶対パスの移行ファイルのディレクトリを読む', () => {
    writePluginFiles('sample', { '0001_create_items.sql': createItems });

    const collected = collect({ id: 'sample', migrations: join(root, 'sample') });

    expect(collected.ok && collected.migrations).toHaveLength(1);
  });

  it('migrations を持たないプラグインは対象にしない', () => {
    expect(collect({ id: 'sample' })).toEqual({ ok: true, migrations: [] });
  });

  it('サブディレクトリと .sql 以外のファイルは読まない', () => {
    writePluginFiles('sample', { '0001_create_items.sql': createItems, 'README.md': '# notes' });
    mkdirSync(join(root, 'sample', 'archive'));
    writeFileSync(join(root, 'sample', 'archive', '0009_drop_everything.sql'), 'DROP TABLE plugin_installations;');

    const collected = collect({ id: 'sample', migrations: './sample' });

    expect(collected.ok && collected.migrations.map(({ name }) => name)).toEqual(['0001_sample__create_items.sql']);
  });

  it.each([
    ['番号がない', 'create_items.sql'],
    ['番号が3桁', '001_create_items.sql'],
    ['番号が5桁', '00001_create_items.sql'],
    ['名前に大文字を含む', '0001_CreateItems.sql'],
    ['名前にハイフンを含む', '0001_create-items.sql'],
    ['番号の後に名前がない', '0001.sql'],
  ])('ファイル名の規則に合わない .sql をエラーにする: %s', (_name, file) => {
    writePluginFiles('sample', { [file]: createItems });

    const errors = errorsOf({ id: 'sample', migrations: './sample' });

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('sample');
    expect(errors[0]).toContain(file);
  });

  it('ディレクトリが無いプラグインをエラーにする', () => {
    const errors = errorsOf({ id: 'sample', migrations: './missing' });

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('sample');
    expect(errors[0]).toContain('missing');
  });

  it('宣言として不正な id のプラグインは、ファイルを読まずエラーにする', () => {
    writePluginFiles('escape', { '0001_x.sql': createItems });

    expect(errorsOf({ id: '../escape', migrations: './escape' })).toHaveLength(1);
  });

  it.each([
    ['接頭辞を持つ表の CREATE TABLE', `CREATE TABLE IF NOT EXISTS ${sample}items (id TEXT);`],
    ['小文字・大文字を区別しない文', `create unique index ${sample}u on ${sample}items (id);`],
    [
      '引用符で囲んだ名前',
      `CREATE TABLE "${sample}items" (id TEXT);\nCREATE INDEX [${sample}i] ON \`${sample}items\` (id);`,
    ],
    ['接頭辞の内側への REFERENCES', `CREATE TABLE ${sample}b (a TEXT REFERENCES ${sample}items(id));`],
    [
      '空白なしの引用符で書いた、接頭辞の内側への REFERENCES',
      `CREATE TABLE ${sample}b (a TEXT REFERENCES"${sample}items"(id), b TEXT REFERENCES\`${sample}items\`(id), c TEXT REFERENCES[${sample}items]);`,
    ],
    [
      '空白なしの引用符で書いた、接頭辞の内側の文',
      `INSERT INTO"${sample}items" (id) VALUES ('a');\nDELETE FROM"${sample}items";\nCREATE INDEX "${sample}i"ON"${sample}items"(id);\nALTER TABLE"${sample}items"RENAME TO"${sample}things";\nDROP TABLE IF EXISTS"${sample}things";`,
    ],
    ['接頭辞の内側への RENAME TO', `ALTER TABLE ${sample}items RENAME TO ${sample}things;`],
    ['ALTER TABLE の ADD COLUMN', `ALTER TABLE ${sample}items ADD COLUMN note TEXT;`],
    ['DROP TABLE と DROP INDEX', `DROP INDEX IF EXISTS ${sample}i;\nDROP TABLE IF EXISTS ${sample}items;`],
    [
      'INSERT と UPDATE と DELETE',
      `INSERT INTO ${sample}items (id) VALUES ('a');\nUPDATE ${sample}items SET id = 'b';\nDELETE FROM ${sample}items;`,
    ],
    [
      'コメントと statement-breakpoint',
      `-- 作成\n/* block */ CREATE TABLE ${sample}a (id TEXT);\n--> statement-breakpoint\nCREATE TABLE ${sample}b (id TEXT)`,
    ],
    [
      '文字列リテラルに含まれる ; と -- と禁止された語',
      `INSERT INTO ${sample}items (id) VALUES ('a; DROP TABLE x; -- PRAGMA');`,
    ],
  ])('許可する文を受け付ける: %s', (_name, sql) => {
    writePluginFiles('sample', { '0001_create_items.sql': sql });

    expect(errorsOf({ id: 'sample', migrations: './sample' })).toEqual([]);
  });

  it.each([
    ['接頭辞の外の表への CREATE TABLE', 'CREATE TABLE other_items (id TEXT);'],
    ['本体の表への CREATE TABLE IF NOT EXISTS', 'CREATE TABLE IF NOT EXISTS plugin_installations (id TEXT);'],
    ['接頭辞の外の表への CREATE INDEX の ON', `CREATE INDEX ${sample}i ON users (id);`],
    ['接頭辞の外の名前の CREATE INDEX', `CREATE INDEX users_i ON ${sample}items (id);`],
    ['接頭辞の外への REFERENCES', `CREATE TABLE ${sample}a (u TEXT REFERENCES users(id));`],
    ['空白なしの "..." で書いた本体の表への REFERENCES', `CREATE TABLE ${sample}a (u TEXT REFERENCES"actors"(id));`],
    ['空白なしの `...` で書いた本体の表への REFERENCES', `CREATE TABLE ${sample}a (u TEXT REFERENCES\`posts\`(id));`],
    ['空白なしの [...] で書いた本体の表への REFERENCES', `CREATE TABLE ${sample}a (u TEXT REFERENCES[actors]);`],
    ['対象を読み取れない REFERENCES', `CREATE TABLE ${sample}a (u TEXT REFERENCES (id));`],
    [
      '接頭辞の内側と外側への REFERENCES の混在',
      `CREATE TABLE ${sample}a (a TEXT REFERENCES ${sample}b(id), u TEXT REFERENCES"actors"(id));`,
    ],
    ['空白なしの引用符で書いた本体の表への INSERT', `INSERT INTO"plugin_installations" (id) VALUES ('a');`],
    ['空白なしの引用符で書いた本体の表への UPDATE', `UPDATE"plugin_installations" SET enabled = 0;`],
    ['空白なしの引用符で書いた本体の表への DELETE', `DELETE FROM"plugin_installations";`],
    ['空白なしの引用符で書いた本体の表への DROP', `DROP TABLE"plugin_installations";`],
    ['空白なしの引用符で書いた本体の表への ALTER', `ALTER TABLE"plugin_installations"ADD COLUMN x TEXT;`],
    ['空白なしの引用符で書いた本体の表への CREATE INDEX の ON', `CREATE INDEX "${sample}i"ON"users"(id);`],
    ['空白なしの引用符で書いた外への RENAME TO', `ALTER TABLE "${sample}items"RENAME TO"users";`],
    ['接頭辞の外への RENAME TO', `ALTER TABLE ${sample}items RENAME TO users;`],
    ['本体の表の ALTER TABLE', 'ALTER TABLE plugin_installations ADD COLUMN x TEXT;'],
    ['本体の表の DROP TABLE', 'DROP TABLE plugin_installations;'],
    ['本体の表の INSERT', 'INSERT INTO plugin_actor_settings (id) VALUES (\'a\');'],
    ['本体の表の UPDATE', 'UPDATE plugin_installations SET enabled = 0;'],
    ['本体の表の DELETE', 'DELETE FROM plugin_installations;'],
    ['別のプラグインの接頭辞の表', `DELETE FROM ${pluginTablePrefix('sample-b')}items;`],
    ['スキーマ名を付けた表', `CREATE TABLE main.${sample}items (id TEXT);`],
    ['CREATE TRIGGER', `CREATE TRIGGER ${sample}t AFTER INSERT ON ${sample}items BEGIN SELECT 1; END;`],
    ['CREATE VIEW', `CREATE VIEW ${sample}v AS SELECT * FROM ${sample}items;`],
    ['PRAGMA', 'PRAGMA foreign_keys = OFF;'],
    ['ATTACH', 'ATTACH DATABASE \'x.db\' AS other;'],
    ['WITH から始まる文', `WITH x AS (SELECT 1) INSERT INTO ${sample}items SELECT * FROM x;`],
    [
      '文字列の中に隠した文を、コメントの記号で見せかけたもの',
      `INSERT INTO ${sample}items VALUES ('--'); DROP TABLE plugin_installations; --');`,
    ],
    ['閉じていない引用符', `INSERT INTO ${sample}items VALUES ('abc);`],
    ['閉じていないブロックコメント', `CREATE TABLE ${sample}a (id TEXT); /* DROP`],
  ])('許可しない文をエラーにする: %s', (_name, sql) => {
    writePluginFiles('sample', { '0001_create_items.sql': sql });

    const errors = errorsOf({ id: 'sample', migrations: './sample' });

    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain('sample');
    expect(errors[0]).toContain('0001_create_items.sql');
  });

  it('接頭辞は、ハイフンの位置が違う別の id の表を許さない', () => {
    writePluginFiles('a', { '0001_init.sql': `CREATE TABLE ${pluginTablePrefix('a-b')}x (id TEXT);` });

    expect(errorsOf({ id: 'a', migrations: './a' })).toHaveLength(1);
  });

  it('複数のファイルと複数のプラグインのエラーを、すべて集める', () => {
    writePluginFiles('sample', {
      '0001_ok.sql': createItems,
      '0002_bad.sql': 'DROP TABLE plugin_installations;\nCREATE VIEW v AS SELECT 1;',
      'bad-name.sql': createItems,
    });

    const errors = errorsOf(
      { id: 'sample', migrations: './sample' },
      { id: 'other', migrations: './missing' },
    );

    expect(errors).toHaveLength(4);
    expect(errors.filter((error) => error.includes('0002_bad.sql'))).toHaveLength(2);
    expect(errors.some((error) => error.includes('bad-name.sql'))).toBe(true);
    expect(errors.some((error) => error.includes('"other"'))).toBe(true);
  });
});

describe('splitPluginMigrationStatements', () => {
  it('コメントを除き、文字列の中の ; では分けない', () => {
    const sql =
      `-- a\nINSERT INTO t VALUES ('x;y'); /* c */ UPDATE t SET a = 1\n--> statement-breakpoint\nDELETE FROM t;`;

    expect(splitPluginMigrationStatements(sql)).toEqual([
      'INSERT INTO t VALUES (\'x;y\')',
      'UPDATE t SET a = 1',
      'DELETE FROM t',
    ]);
  });
});

describe('writePluginMigrations', () => {
  it('前回の生成物を消してから、移行ファイルを書く', () => {
    const outDir = join(root, 'out');
    writePluginMigrations(outDir, [{ pluginId: 'sample', name: '0001_sample__old.sql', sql: createItems }]);

    writePluginMigrations(outDir, [{ pluginId: 'sample', name: '0002_sample__new.sql', sql: 'SELECT 1;' }]);

    expect(readdirSync(outDir)).toEqual(['0002_sample__new.sql']);
    expect(readFileSync(join(outDir, '0002_sample__new.sql'), 'utf8')).toBe('SELECT 1;');
  });

  it('移行ファイルが 0 件でもディレクトリを作る', () => {
    const outDir = join(root, 'nested', 'out');

    writePluginMigrations(outDir, []);

    expect(existsSync(outDir)).toBe(true);
    expect(readdirSync(outDir)).toEqual([]);
  });
});
