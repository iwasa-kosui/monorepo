import { chunkInsertRows, definePlugin, PluginDbError } from '@iwasa-kosui/iori-plugin-api';
import { env } from 'cloudflare:test';
import { count, eq } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { beforeAll, describe, expect, it } from 'vitest';

import { createSafeFetcher } from '../src/adaptor/http/safeFetch.ts';
import { createPluginContextFactory, PLUGIN_DB_LIMITS } from '../src/plugin/pluginContext.ts';

const ORIGIN = 'https://iori.example';

const notes = sqliteTable('plugin_alpha__notes', { id: integer('id').primaryKey(), body: text('body').notNull() });

const plugin = definePlugin({
  id: 'alpha',
  apiVersion: '^0.1.0',
  scope: 'instance',
  capabilities: ['db'],
  schema: { notes },
  extensions: {},
});

const newContext = () =>
  createPluginContextFactory({ fetcher: createSafeFetcher({ origin: ORIGIN }), origin: ORIGIN, db: env.DB })({
    plugin,
    settings: { instance: {} },
    secrets: { get: async () => undefined },
    log: { info: () => undefined, warn: () => undefined, error: () => undefined },
  });

const rowsOf = (from: number, total: number) =>
  Array.from({ length: total }, (_, offset) => ({ id: from + offset, body: `note ${from + offset}` }));

describe('ctx.db on workerd D1', () => {
  beforeAll(async () => {
    await env.DB.exec('CREATE TABLE plugin_alpha__notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
  });

  it('chunkInsertRows で分けた複数行の insert を batch で書き込み、select で読み戻す', async () => {
    const ctx = newContext();

    const chunks = chunkInsertRows(notes, rowsOf(0, 250));
    await ctx.db.batch(chunks.map((chunk) => ctx.db.insert(notes).values(chunk)) as [never, ...never[]]);

    const [total] = await ctx.db.select({ total: count() }).from(notes);
    const [picked] = await ctx.db.select().from(notes).where(eq(notes.id, 123));
    expect(total?.total).toBe(250);
    expect(picked).toEqual({ id: 123, body: 'note 123' });
  });

  it('上限を超える batch を、1 文も実行せずに limit_exceeded にする', async () => {
    const ctx = newContext();
    const [before] = await ctx.db.select({ total: count() }).from(notes);

    const inserts = rowsOf(1000, PLUGIN_DB_LIMITS.maxStatements + 1).map((row) => ctx.db.insert(notes).values(row));
    const caught = await ctx.db.batch(inserts as [never, ...never[]]).then(() => undefined, (error: unknown) => error);

    const [after] = await ctx.db.select({ total: count() }).from(notes);
    expect(caught).toBeInstanceOf(PluginDbError);
    expect((caught as PluginDbError).reason).toBe('limit_exceeded');
    expect(after?.total).toBe(before?.total);
  });
});
