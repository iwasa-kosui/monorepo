import { describe, expect, it } from 'vitest';

import { createSqliteD1Fixture } from '../../src/adaptor/d1/__tests__/sqliteFixture.ts';
import { publishChildDiagnostics } from '../hosted-workflow.mjs';
import {
  buildRows,
  durationOf,
  noticeLines,
  xDataSql,
  xDataStats,
  xDataStatsFailureLines,
  xDataTargets,
} from '../x-data-stats.mjs';

const accountId = 'b'.repeat(32);
const token = 'api-token-value-for-fixture-0123456789';
const generation = 'prd20261102a';
const databaseName = `iori-production-${generation}`;
const databaseUuid = '11111111-1111-4111-8111-111111111111';
const databasePath = `/accounts/${accountId}/d1/database/${databaseUuid}`;
const now = Date.UTC(2026, 10, 5, 12, 0, 0);
const env = (overrides: Record<string, string | undefined> = {}) => ({
  IORI_ENVIRONMENT: 'production',
  IORI_GENERATION: generation,
  CLOUDFLARE_ACCOUNT_ID: accountId,
  CLOUDFLARE_API_TOKEN: token,
  ...overrides,
});
const diag = (stage: string, reason: string) =>
  `IORI_DIAG stage=${stage} program=none exit=none signal=none reason=${reason}`;
const json = (result: unknown, status = 200) =>
  new Response(JSON.stringify({ success: status === 200, errors: [], messages: [], result }), { status });

type Fixture = ReturnType<typeof createSqliteD1Fixture>;
type Call = { method: string; path: string; sql?: string };
const fakeFetch = (fixture: Fixture, options: { names?: string[]; meta?: Record<string, unknown> } = {}) => {
  const calls: Call[] = [];
  const fetchRequest = async (url: URL, init: RequestInit) => {
    const path = url.pathname.replace('/client/v4', '');
    const method = String(init.method);
    const sql = init.body === undefined ? undefined : (JSON.parse(String(init.body)) as { sql: string }).sql;
    calls.push({ method, path, sql });
    if (method === 'GET' && path === `/accounts/${accountId}/d1/database`) {
      return json((options.names ?? [databaseName, 'iori']).map((name) => ({ name, uuid: databaseUuid })));
    }
    if (method === 'GET' && path === databasePath) return json({ name: databaseName, uuid: databaseUuid });
    if (method === 'POST' && path === `${databasePath}/query`) {
      return json(
        sql!.split(';\n').map((statement) => ({
          results: fixture.sqlite.prepare(statement).all(),
          success: true,
          meta: options.meta ?? {},
        })),
      );
    }
    return json(null, 404);
  };
  return { calls, fetchRequest: fetchRequest as unknown as typeof fetch };
};
const run = async (
  fixture: Fixture,
  overrides: Record<string, string | undefined> = {},
  options: { names?: string[]; meta?: Record<string, unknown> } = {},
) => {
  const { calls, fetchRequest } = fakeFetch(fixture, options);
  const notices: string[] = [];
  const outputs: string[] = [];
  let error: unknown;
  try {
    await xDataStats({
      env: env(overrides),
      fetchRequest,
      notice: (line) => notices.push(line),
      output: (text) => outputs.push(text),
      now,
    });
  } catch (caught) {
    error = caught;
  }
  const queries = calls.filter((call) => call.method === 'POST').map((call) => call.sql!);
  return { calls, queries, notices, outputs, error };
};

describe('x-data-stats SQL', () => {
  it('is a single SELECT statement that starts with WITH and has no write statement', () => {
    expect(xDataSql).toMatch(/^WITH /);
    const withoutLiterals = xDataSql.replace(/'[^']*'/g, '\'\'');
    expect(withoutLiterals).not.toMatch(/\b(?:INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|CREATE|PRAGMA|ATTACH|VACUUM)\b/i);
    expect(xDataSql).not.toContain(';');
  });
  it('sends only that SELECT statement to D1 and changes nothing', async () => {
    const fixture = createSqliteD1Fixture();
    const before = fixture.sqlite.prepare('SELECT total_changes() AS n').get();
    const { queries, error } = await run(fixture);
    expect(error).toBeUndefined();
    expect(queries).toEqual([xDataSql]);
    expect(fixture.sqlite.prepare('SELECT total_changes() AS n').get()).toEqual(before);
  });
  it('runs on an empty database migrated from 0000 to the latest and counts 0 in every row', async () => {
    const fixture = createSqliteD1Fixture();
    const rows = fixture.sqlite.prepare(xDataSql).all() as Array<{ target: string; n: number }>;
    expect(rows.map((row) => row.target)).toEqual([...xDataTargets]);
    expect(rows).toHaveLength(46);
    expect(rows.filter((row) => row.n !== 0)).toEqual([]);
  });
});

describe('x-data-stats result', () => {
  it('prints the target and the count of every row without any post text', async () => {
    const { outputs, notices, error } = await run(createSqliteD1Fixture());
    expect(error).toBeUndefined();
    const result = JSON.parse(outputs[0]);
    expect(result.generatedAt).toBe(new Date(now).toISOString());
    expect(result.rows).toEqual(xDataTargets.map((target) => ({ target, n: 0 })));
    expect(Object.keys(result.rows[0]).sort()).toEqual(['n', 'target']);
    expect(notices).toEqual([
      ...xDataTargets.map((target) => `IORI_NOTICE x-data-stats target=${target} n=0`),
      'IORI_NOTICE x-data-stats duration_ms=不明',
    ]);
    expect(result.durationMs).toBeNull();
  });
  it('prints the duration that D1 reports in meta.duration', async () => {
    const { outputs, notices, error } = await run(createSqliteD1Fixture(), {}, { meta: { duration: 12.3456 } });
    expect(error).toBeUndefined();
    expect(JSON.parse(outputs[0]).durationMs).toBe(12.346);
    expect(notices.at(-1)).toBe('IORI_NOTICE x-data-stats duration_ms=12.346');
  });
  it.each([
    ['a text', 'slow'],
    ['a negative number', -1],
    ['a missing value', undefined],
    ['null', null],
  ])('prints the duration as unknown when meta.duration is %s', async (_label, duration) => {
    const { outputs, notices } = await run(createSqliteD1Fixture(), {}, { meta: { duration } });
    expect(JSON.parse(outputs[0]).durationMs).toBeNull();
    expect(notices.at(-1)).toBe('IORI_NOTICE x-data-stats duration_ms=不明');
    expect(durationOf([{ meta: { duration } }])).toBeNull();
  });
  it('lets every notice line through the public log filter', async () => {
    const written: string[] = [];
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;
    try {
      await publishChildDiagnostics(
        noticeLines(buildRows([{ results: xDataTargets.map((target) => ({ target, n: 123456 })) }]), 12.346).concat(
          'IORI_NOTICE x-data-stats duration_ms=不明',
        ).join('\n'),
      );
    } finally {
      process.stderr.write = original;
    }
    expect(written).toEqual([
      ...xDataTargets.map((target) => `IORI_NOTICE x-data-stats target=${target} n=123456\n`),
      'IORI_NOTICE x-data-stats duration_ms=12.346\n',
      'IORI_NOTICE x-data-stats duration_ms=不明\n',
    ]);
  });
  it.each([
    ['no result', []],
    ['two results', [{ results: [] }, { results: [] }]],
    ['a missing row', [{ results: xDataTargets.slice(1).map((target) => ({ target, n: 0 })) }]],
    ['an unexpected target', [{ results: xDataTargets.map((_target, index) => ({ target: `body ${index}`, n: 0 })) }]],
    ['a negative count', [{ results: xDataTargets.map((target) => ({ target, n: -1 })) }]],
    ['a text count', [{ results: xDataTargets.map((target) => ({ target, n: 'many' })) }]],
  ])('rejects %s', (_label, results) => {
    expect(() => buildRows(results)).toThrow('D1 query result is invalid.');
  });
});

describe('x-data-stats input and database checks', () => {
  it.each([
    ['staging', { IORI_ENVIRONMENT: 'staging' }, 'config-invalid'],
    ['without a generation', { IORI_GENERATION: '' }, 'config-invalid'],
    ['with a bad account id', { CLOUDFLARE_ACCOUNT_ID: 'not-hex' }, 'config-invalid'],
    ['without an account id', { CLOUDFLARE_ACCOUNT_ID: '' }, 'credentials-missing'],
    ['without a token', { CLOUDFLARE_API_TOKEN: '' }, 'credentials-missing'],
  ])('fails without any request when the input is %s', async (_label, overrides, reason) => {
    const { calls, error, outputs } = await run(createSqliteD1Fixture(), overrides);
    expect(calls).toEqual([]);
    expect(outputs).toEqual([]);
    expect(xDataStatsFailureLines(error)).toEqual([diag('x-data-stats', reason)]);
  });
  it.each([
    ['is missing', [], 'resource-missing'],
    ['is listed twice', [databaseName, databaseName], 'resource-ambiguous'],
  ])('fails without a query when the D1 name %s', async (_label, names, reason) => {
    const { calls, error } = await run(createSqliteD1Fixture(), {}, { names });
    expect(calls.filter((call) => call.method === 'POST')).toEqual([]);
    expect(xDataStatsFailureLines(error)).toEqual([diag('x-data-stats-resolve', reason)]);
  });
  it('keeps the token, the account id and ids out of the failure lines', async () => {
    const { error } = await run(createSqliteD1Fixture(), {}, { names: [] });
    for (const line of xDataStatsFailureLines(error)) {
      expect(line).not.toContain(token);
      expect(line).not.toContain(accountId);
      expect(line).not.toContain(databaseUuid);
    }
  });
});
