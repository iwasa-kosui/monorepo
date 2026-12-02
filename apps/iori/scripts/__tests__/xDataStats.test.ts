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
type FakeOptions = { names?: string[]; meta?: Record<string, unknown>; queryResponse?: () => Response };
const fakeFetch = (fixture: Fixture, options: FakeOptions = {}) => {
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
      if (options.queryResponse) return options.queryResponse();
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
  options: FakeOptions = {},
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
    expect(rows).toHaveLength(54);
    expect(rows.filter((row) => row.n !== 0)).toEqual([]);
  });
});

const insertEvent = (
  fixture: Fixture,
  eventId: string,
  eventName: string,
  state: string | null,
  payload: string | null,
) =>
  fixture.sqlite.prepare(
    'INSERT INTO domain_events (eventId, aggregateId, aggregateName, aggregateState, eventName, eventPayload, occurredAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(eventId, `{"id":"${eventId}"}`, 'digest', state, eventName, payload, 1);
const countOf = (outputs: string[], prefix: string) =>
  (JSON.parse(outputs[0]).rows as Array<{ target: string; n: number }>)
    .filter((row) => row.target.startsWith(prefix))
    .map((row) => row.n);

describe('x-data-stats with digest.created rows that are not JSON', () => {
  it('succeeds and counts the rows that are not JSON without counting NULL', async () => {
    const fixture = createSqliteD1Fixture();
    insertEvent(fixture, 'a', 'digest.created', 'not json', '{"xPostsPostId":"post-1"}');
    insertEvent(fixture, 'b', 'digest.created', '{"xPostsPostId":"post-2"}', '{broken');
    insertEvent(fixture, 'c', 'digest.created', null, null);
    insertEvent(fixture, 'd', 'digest.created', '', 'oops');
    insertEvent(fixture, 'e', 'digest.created', 'also not json', null);
    insertEvent(fixture, 'f', 'digest.updated', 'not json', 'not json');
    const { outputs, error } = await run(fixture);
    expect(error).toBeUndefined();
    const rows = JSON.parse(outputs[0]).rows as Array<{ target: string; n: number }>;
    expect(rows.find((row) => row.target.startsWith('X の節の投稿 ID'))?.n).toBe(2);
    expect(rows.filter((row) => row.target.startsWith('JSON 確認'))).toEqual([
      { target: 'JSON 確認: digest.created の aggregateState が JSON として読めない行（消さない）', n: 3 },
      { target: 'JSON 確認: digest.created の eventPayload が JSON として読めない行（消さない）', n: 2 },
    ]);
  });
  it('counts 0 in both JSON check rows when every digest.created row is JSON or NULL', async () => {
    const fixture = createSqliteD1Fixture();
    insertEvent(fixture, 'a', 'digest.created', '{"xPostsPostId":"post-1"}', '{}');
    insertEvent(fixture, 'b', 'digest.created', null, null);
    const { outputs, error } = await run(fixture);
    expect(error).toBeUndefined();
    expect(countOf(outputs, 'JSON 確認')).toEqual([0, 0]);
  });
  it('guards every json_extract in the SQL with json_valid', () => {
    const extracts = xDataSql.match(/json_extract\((\w+),/g) ?? [];
    const guarded = xDataSql.match(/CASE WHEN json_valid\((\w+)\) THEN json_extract\(\1,/g) ?? [];
    expect(extracts.length).toBeGreaterThan(0);
    expect(guarded).toHaveLength(extracts.length);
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

describe('x-data-stats D1 error classification', () => {
  const rejected = (body: string, status = 400) => () => new Response(body, { status });
  const errorBody = (message: string) => JSON.stringify({ success: false, errors: [{ code: 7500, message }] });
  const failure = async (body: string, status = 400) => {
    const { error, outputs } = await run(createSqliteD1Fixture(), {}, { queryResponse: rejected(body, status) });
    expect(outputs).toEqual([]);
    return xDataStatsFailureLines(error);
  };
  it('prints the malformed-json class and keeps the message out of the lines', async () => {
    const lines = await failure(errorBody('D1_ERROR: malformed JSON: secret-fixture-text'));
    expect(lines).toEqual([
      diag('x-data-stats-query', 'd1-error-malformed-json'),
      diag('x-data-stats-query', 'd1-http-400'),
    ]);
    for (const line of lines) {
      expect(line).not.toContain('malformed JSON');
      expect(line).not.toContain('secret-fixture-text');
    }
  });
  it('lets the class line through the public log filter', async () => {
    const lines = await failure(errorBody('malformed JSON: secret-fixture-text'));
    const written: string[] = [];
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;
    try {
      await publishChildDiagnostics(lines.join('\n'));
    } finally {
      process.stderr.write = original;
    }
    expect(written).toEqual(lines.map((line) => `${line}\n`));
  });
  it.each([
    ['no such table: posts', 'd1-error-no-such-table'],
    ['no such column: xPostsPostId', 'd1-error-no-such-column'],
    ['near "FROM": syntax error at offset 12', 'd1-error-syntax-error'],
    ['something else failed', 'd1-error-other'],
  ])('classifies the message %j as %s', async (message, reason) => {
    expect(await failure(errorBody(message))).toEqual([
      diag('x-data-stats-query', reason),
      diag('x-data-stats-query', 'd1-http-400'),
    ]);
  });
  it.each([
    ['a body that is not JSON', 'Bad Request: secret-fixture-text'],
    ['an empty body', ''],
    ['JSON without errors', '{"success":false}'],
    ['errors that are not a list', '{"errors":"malformed JSON"}'],
    ['a message that is not a string', '{"errors":[{"message":42}]}'],
    ['a body longer than 4096 bytes', errorBody(`${'x'.repeat(5000)} malformed JSON`)],
  ])('classifies %s as other', async (_label, body) => {
    const lines = await failure(body);
    expect(lines).toEqual([diag('x-data-stats-query', 'd1-error-other'), diag('x-data-stats-query', 'd1-http-400')]);
    for (const line of lines) expect(line).not.toContain('secret-fixture-text');
  });
  it('keeps the api-forbidden reason and adds the class for a 403', async () => {
    expect(await failure(errorBody('malformed JSON'), 403)).toEqual([
      diag('x-data-stats-query', 'd1-error-malformed-json'),
      diag('x-data-stats-query', 'api-forbidden'),
    ]);
  });
});
