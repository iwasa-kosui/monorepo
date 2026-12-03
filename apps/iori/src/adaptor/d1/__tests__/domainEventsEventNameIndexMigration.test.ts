import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteD1Fixture } from './sqliteFixture.ts';

const migrationsDir = new URL('../../../../drizzle-d1/', import.meta.url);
const migrationFile = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort()
  .find((name) => name.includes('domain_events_event_name_idx'));

const fixtures: ReturnType<typeof createSqliteD1Fixture>[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const indexColumns = (fixture: ReturnType<typeof createSqliteD1Fixture>, index: string) =>
  (fixture.sqlite.prepare(`PRAGMA index_info('${index}')`).all() as Array<{ name: string }>).map((row) => row.name);

describe('domain_events の eventName の索引の migration', () => {
  it('migration を適用した DB の domain_events に eventName だけの索引がある', () => {
    const fixture = createSqliteD1Fixture();
    fixtures.push(fixture);
    expect(indexColumns(fixture, 'domain_events_event_name_idx')).toEqual(['eventName']);
  });

  it('索引を足すだけで、domain_events の行を変えず、eventName で絞る検索が索引を使う', () => {
    const fixture = createSqliteD1Fixture();
    fixtures.push(fixture);
    const { sqlite } = fixture;
    sqlite.exec('DROP INDEX domain_events_event_name_idx');
    const insert = sqlite.prepare(
      'INSERT INTO domain_events (eventId, aggregateId, aggregateName, aggregateState, eventName, eventPayload, occurredAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    insert.run('e1', 'a1', 'digest', null, 'digest.created', '{}', 1);
    insert.run('e2', 'a2', 'digest', null, 'digest.xPostsRemoved', '{}', 2);
    const rowsBefore = sqlite.prepare('SELECT * FROM domain_events ORDER BY eventId').all();
    if (migrationFile === undefined) throw new Error('domain_events_event_name_idx の migration が見つからない');
    const migration = readFileSync(new URL(migrationFile, migrationsDir), 'utf8');
    expect(migration.trim()).toBe(
      'CREATE INDEX IF NOT EXISTS `domain_events_event_name_idx` ON `domain_events` (`eventName`);',
    );
    sqlite.exec(migration);
    expect(sqlite.prepare('SELECT * FROM domain_events ORDER BY eventId').all()).toEqual(rowsBefore);
    expect(indexColumns(fixture, 'domain_events_event_name_idx')).toEqual(['eventName']);
    const plan = sqlite.prepare('EXPLAIN QUERY PLAN SELECT count(*) FROM domain_events WHERE eventName = ?')
      .all('digest.created') as Array<{ detail: string }>;
    expect(plan.map((row) => row.detail).join('\n')).toContain('domain_events_event_name_idx');
  });
});
