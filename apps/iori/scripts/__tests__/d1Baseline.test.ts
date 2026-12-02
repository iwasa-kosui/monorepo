import { expect, it } from 'vitest';

import { decideD1Baseline, parseInitialMigrationTables, readInitialMigration } from '../d1-baseline.mjs';

it('parses the table names that the initial migration creates', () => {
  expect(
    parseInitialMigrationTables(
      'CREATE TABLE `actors` (\n\t`id` text\n);\n--> statement-breakpoint\nCREATE UNIQUE INDEX `actors_uri_unique` ON `actors` (`uri`);\nCREATE TABLE `domain_events` (\n\t`eventId` text\n);',
    ),
  ).toEqual(['actors', 'domain_events']);
  expect(parseInitialMigrationTables('CREATE INDEX `x` ON `y` (`z`);')).toEqual([]);
});
it('lists every table that the real initial migration creates', async () => {
  const tables = (await readInitialMigration())?.tables ?? [];
  expect(tables).toContain('actors');
  expect(tables).toContain('domain_events');
  expect(tables.length).toBeGreaterThan(5);
});
it.each([
  [['a', 'b'], ['a', 'b', 'd1_migrations'], 3, 'apply'],
  [['a', 'b'], ['a', 'b'], undefined, 'baseline'],
  [['a', 'b'], ['a', 'b', 'd1_migrations'], 0, 'baseline'],
  [['a', 'b'], [], undefined, 'apply'],
  [['a', 'b'], ['d1_migrations'], 0, 'apply'],
  [['a', 'b'], ['a'], undefined, 'mismatch'],
  [['a', 'b'], ['a', 'd1_migrations'], 0, 'mismatch'],
])(
  'decides the baseline for %j with present %j and %s rows as %s',
  (initialTables, presentTables, rows, expected) => {
    expect(decideD1Baseline({ initialTables, presentTables, migrationRows: rows })).toBe(expected);
  },
);
