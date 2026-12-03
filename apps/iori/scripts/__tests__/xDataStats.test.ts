import { describe, expect, it } from 'vitest';

import { createSqliteD1Fixture } from '../../src/adaptor/d1/__tests__/sqliteFixture.ts';
import { publishChildDiagnostics } from '../hosted-workflow.mjs';
import {
  buildRow,
  durationOf,
  noticeLines,
  statementGapMs,
  xDataStatements,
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
type FakeOptions = {
  names?: string[];
  meta?: Record<string, unknown>;
  queryResponse?: (index: number) => Response | undefined;
};
const fakeFetch = (fixture: Fixture, options: FakeOptions = {}) => {
  const calls: Call[] = [];
  let queryCount = 0;
  let active = 0;
  const concurrency = { max: 0 };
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
      const index = queryCount;
      queryCount += 1;
      active += 1;
      concurrency.max = Math.max(concurrency.max, active);
      try {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const response = options.queryResponse?.(index);
        if (response) return response;
        return json([{ results: fixture.sqlite.prepare(sql!).all(), success: true, meta: options.meta ?? {} }]);
      } finally {
        active -= 1;
      }
    }
    return json(null, 404);
  };
  return { calls, concurrency, fetchRequest: fetchRequest as unknown as typeof fetch };
};
const run = async (
  fixture: Fixture,
  overrides: Record<string, string | undefined> = {},
  options: FakeOptions = {},
) => {
  const { calls, concurrency, fetchRequest } = fakeFetch(fixture, options);
  const notices: string[] = [];
  const outputs: string[] = [];
  const sleeps: number[] = [];
  let error: unknown;
  try {
    await xDataStats({
      env: env(overrides),
      fetchRequest,
      notice: (line) => notices.push(line),
      output: (text) => outputs.push(text),
      now,
      sleep: async (ms: number) => {
        sleeps.push(ms);
      },
    });
  } catch (caught) {
    error = caught;
  }
  const queries = calls.filter((call) => call.method === 'POST').map((call) => call.sql!);
  return { calls, queries, notices, outputs, error, concurrency, sleeps };
};

const D1_MAX_COMPOUND_TERMS = 5;
const D1_MAX_LIKE_PATTERN_BYTES = 50;
const D1_MAX_STATEMENT_BYTES = 100_000;
const withoutLiterals = (sql: string) => sql.replace(/'[^']*'/g, '\'\'');
// SQLite counts terms per SELECT chain, so each parenthesized subquery is a separate chain.
const longestCompoundChain = (sql: string) => {
  const stack = [0];
  let longest = 1;
  for (const token of withoutLiterals(sql).matchAll(/\(|\)|\b(?:UNION|INTERSECT|EXCEPT)\b/g)) {
    if (token[0] === '(') stack.push(0);
    else if (token[0] === ')') longest = Math.max(longest, (stack.pop() ?? 0) + 1);
    else stack[stack.length - 1] += 1;
  }
  return Math.max(longest, stack[0] + 1);
};
const likePatterns = (sql: string) => [...sql.matchAll(/\b(?:LIKE|GLOB)\s+'([^']*)'/g)].map((match) => match[1]);

describe('x-data-stats SQL', () => {
  it('has one statement per target and each is a single SELECT that counts that target', () => {
    expect(xDataStatements).toHaveLength(xDataTargets.length);
    expect(xDataTargets).toHaveLength(54);
    for (const [index, statement] of xDataStatements.entries()) {
      expect(statement).toMatch(/^(?:WITH xp\(postId\) AS \(.+?\) )?SELECT '[^']+' AS target, count\(\*\) AS n FROM /);
      expect(statement).toContain(`SELECT '${xDataTargets[index]}' AS target, count(*) AS n FROM `);
      expect(withoutLiterals(statement)).not.toMatch(
        /\b(?:INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|CREATE|PRAGMA|ATTACH|VACUUM)\b/i,
      );
      expect(statement).not.toContain(';');
    }
  });
  it('keeps every compound SELECT chain within the 5 terms that D1 allows', () => {
    for (const statement of xDataStatements) {
      expect(longestCompoundChain(statement)).toBeLessThanOrEqual(D1_MAX_COMPOUND_TERMS);
    }
  });
  it('counts the terms of a chain per SELECT, with a subquery as its own chain', () => {
    expect(longestCompoundChain('SELECT 1')).toBe(1);
    expect(longestCompoundChain('SELECT 1 UNION ALL SELECT 2 UNION SELECT 3')).toBe(3);
    expect(longestCompoundChain('SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6'))
      .toBe(6);
    expect(
      longestCompoundChain('SELECT n FROM (SELECT 1 UNION SELECT 2) UNION SELECT n FROM (SELECT 3 UNION SELECT 4)'),
    )
      .toBe(2);
    expect(longestCompoundChain('SELECT 1 WHERE x IN (SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION ALL SELECT 4)'))
      .toBe(4);
  });
  it('keeps every LIKE and GLOB pattern within 50 bytes and every statement within 100000 bytes', () => {
    const patterns = xDataStatements.flatMap(likePatterns);
    expect(patterns.length).toBeGreaterThan(0);
    for (const pattern of patterns) expect(Buffer.byteLength(pattern)).toBeLessThanOrEqual(D1_MAX_LIKE_PATTERN_BYTES);
    for (const statement of xDataStatements) {
      expect(Buffer.byteLength(statement)).toBeLessThanOrEqual(D1_MAX_STATEMENT_BYTES);
    }
  });
  it('sends the statements one at a time in order and changes nothing', async () => {
    const fixture = createSqliteD1Fixture();
    const before = fixture.sqlite.prepare('SELECT total_changes() AS n').get();
    const { queries, error, concurrency } = await run(fixture);
    expect(error).toBeUndefined();
    expect(queries).toEqual([...xDataStatements]);
    expect(concurrency.max).toBe(1);
    expect(fixture.sqlite.prepare('SELECT total_changes() AS n').get()).toEqual(before);
  });
  it('runs on an empty database migrated from 0000 to the latest and counts 0 in every row', () => {
    const fixture = createSqliteD1Fixture();
    const rows = xDataStatements.flatMap((statement) =>
      fixture.sqlite.prepare(statement).all() as Array<{ target: string; n: number }>
    );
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
    const sql = xDataStatements.join('\n');
    const extracts = sql.match(/json_extract\((\w+),/g) ?? [];
    const guarded = sql.match(/CASE WHEN json_valid\((\w+)\) THEN json_extract\(\1,/g) ?? [];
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
  it('rounds the duration that D1 reports in meta.duration to 3 decimals for each statement', async () => {
    const { outputs, notices, error } = await run(createSqliteD1Fixture(), {}, { meta: { duration: 12.3456 } });
    expect(error).toBeUndefined();
    expect(JSON.parse(outputs[0]).durationMs).toBe(666.684);
    expect(notices.at(-1)).toBe('IORI_NOTICE x-data-stats duration_ms=666.684');
  });
  it('prints the duration as unknown when only one statement lacks meta.duration', async () => {
    const fixture = createSqliteD1Fixture();
    const { fetchRequest } = fakeFetch(fixture, { meta: { duration: 1 } });
    let count = 0;
    const lacking = (async (url: URL, init: RequestInit) => {
      const response = await (fetchRequest as unknown as (url: URL, init: RequestInit) => Promise<Response>)(url, init);
      if (init.method !== 'POST') return response;
      count += 1;
      if (count !== 7) return response;
      const body = await response.json() as { result: Array<{ meta: object }> };
      body.result[0].meta = {};
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    const notices: string[] = [];
    const outputs: string[] = [];
    await xDataStats({
      env: env(),
      fetchRequest: lacking,
      notice: (line) => notices.push(line),
      output: (text) => outputs.push(text),
      now,
      sleep: async () => {},
    });
    expect(JSON.parse(outputs[0]).durationMs).toBeNull();
    expect(notices.at(-1)).toBe('IORI_NOTICE x-data-stats duration_ms=不明');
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
        noticeLines(xDataTargets.map((target) => ({ target, n: 123456 })), 12.346).concat(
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
  it('adds up the durations that D1 reports for the statements', async () => {
    const { outputs, notices, error } = await run(createSqliteD1Fixture(), {}, { meta: { duration: 0.5 } });
    expect(error).toBeUndefined();
    expect(JSON.parse(outputs[0]).durationMs).toBe(27);
    expect(notices.at(-1)).toBe('IORI_NOTICE x-data-stats duration_ms=27');
  });
  const target = xDataTargets[0];
  it('accepts a result that holds the one expected row', () => {
    expect(buildRow([{ results: [{ target, n: 3 }] }], target)).toEqual({ target, n: 3 });
  });
  it.each([
    ['no result', []],
    ['two results', [{ results: [{ target, n: 0 }] }, { results: [{ target, n: 0 }] }]],
    ['no row', [{ results: [] }]],
    ['two rows', [{ results: [{ target, n: 0 }, { target, n: 0 }] }]],
    ['an unexpected target', [{ results: [{ target: 'body', n: 0 }] }]],
    ['a negative count', [{ results: [{ target, n: -1 }] }]],
    ['a text count', [{ results: [{ target, n: 'many' }] }]],
  ])('rejects %s', (_label, results) => {
    expect(() => buildRow(results, target)).toThrow('D1 query result is invalid.');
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
  const errorBody = (message: string) => JSON.stringify({ success: false, errors: [{ code: 7500, message }] });
  const failAt = (indexes: Record<number, Response>) => (index: number) => indexes[index];
  const failure = async (body: string, status = 400, sent = xDataStatements.length) => {
    const { error, outputs, calls } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: failAt({ 0: new Response(body, { status }) }) },
    );
    expect(outputs).toEqual([]);
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(sent);
    return xDataStatsFailureLines(error);
  };
  it('prints the malformed-json class and keeps the message out of the lines', async () => {
    const lines = await failure(errorBody('D1_ERROR: malformed JSON: secret-fixture-text'));
    expect(lines).toEqual([
      diag('x-data-stats-query', 'd1-error-malformed-json'),
      diag('x-data-stats-query', 'statement-1'),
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
    ['too many terms in compound SELECT', 'd1-error-compound-select-limit'],
    ['D1_ERROR: too many terms in compound SELECT at offset 4: SQLITE_ERROR', 'd1-error-compound-select-limit'],
    ['D1 DB is overloaded. Too many resources consumed within a 10 second window', 'd1-error-overloaded'],
    ['something else failed', 'd1-error-other'],
  ])('classifies the message %j as %s', async (message, reason) => {
    expect(await failure(errorBody(message))).toEqual([
      diag('x-data-stats-query', reason),
      diag('x-data-stats-query', 'statement-1'),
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
    expect(lines).toEqual([
      diag('x-data-stats-query', 'd1-error-other'),
      diag('x-data-stats-query', 'statement-1'),
      diag('x-data-stats-query', 'd1-http-400'),
    ]);
    for (const line of lines) expect(line).not.toContain('secret-fixture-text');
  });
  it('keeps the api-forbidden reason and adds the class for a 403', async () => {
    expect(await failure(errorBody('malformed JSON'), 403, 1)).toEqual([
      diag('x-data-stats-query', 'd1-error-malformed-json'),
      diag('x-data-stats-query', 'statement-1'),
      diag('x-data-stats-query', 'api-forbidden'),
    ]);
  });
});

describe('x-data-stats when one statement fails', () => {
  const compoundSelectLimit = () =>
    new Response('{"errors":[{"message":"too many terms in compound SELECT"}]}', { status: 400 });
  const rowCount = xDataTargets.length;
  it('prints the notices of the other statements and names the failed statement without the message', async () => {
    const failedIndex = 29;
    const { notices, outputs, error, calls } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === failedIndex ? compoundSelectLimit() : undefined) },
    );
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(rowCount);
    expect(notices).toEqual([
      ...xDataTargets.filter((_target, index) => index !== failedIndex).map((target) =>
        `IORI_NOTICE x-data-stats target=${target} n=0`
      ),
      'IORI_NOTICE x-data-stats duration_ms=不明',
    ]);
    expect(notices.join('\n')).not.toContain(xDataTargets[failedIndex]);
    expect(outputs).toEqual([]);
    expect(error).toBeInstanceOf(Error);
    const lines = xDataStatsFailureLines(error);
    expect(lines).toEqual([
      diag('x-data-stats-query', 'd1-error-compound-select-limit'),
      diag('x-data-stats-query', 'statement-30'),
      diag('x-data-stats-query', 'd1-http-400'),
    ]);
    for (const line of lines) expect(line.toLowerCase()).not.toContain('too many terms');
    expect(xDataStatements[failedIndex]).toContain(xDataTargets[failedIndex]);
  });
  it('lets the failure lines and the notice lines through the public log filter', async () => {
    const { notices, error } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === 29 ? compoundSelectLimit() : undefined) },
    );
    const lines = xDataStatsFailureLines(error);
    const written: string[] = [];
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;
    try {
      await publishChildDiagnostics([...notices, ...lines].join('\n'));
    } finally {
      process.stderr.write = original;
    }
    expect(written).toEqual([...notices, ...lines].map((line) => `${line}\n`));
  });
  it('groups the failed statements under the class of each failure', async () => {
    const { error } = await run(
      createSqliteD1Fixture(),
      {},
      {
        queryResponse: (index) =>
          index === 2 || index === 9
            ? compoundSelectLimit()
            : index === 5
            ? new Response('{"errors":[{"message":"no such table: posts"}]}', { status: 400 })
            : undefined,
      },
    );
    expect(xDataStatsFailureLines(error)).toEqual([
      diag('x-data-stats-query', 'd1-error-compound-select-limit'),
      diag('x-data-stats-query', 'statement-3'),
      diag('x-data-stats-query', 'd1-error-no-such-table'),
      diag('x-data-stats-query', 'statement-6'),
      diag('x-data-stats-query', 'statement-10'),
      diag('x-data-stats-query', 'd1-http-400'),
    ]);
  });
  it('keeps the first statement of every class within the 8 lines that the public log keeps', async () => {
    const noSuchTable = () => new Response('{"errors":[{"message":"no such table: posts"}]}', { status: 400 });
    const { error } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index < 25 ? compoundSelectLimit() : index < 50 ? noSuchTable() : undefined) },
    );
    expect(xDataStatsFailureLines(error)).toEqual([
      diag('x-data-stats-query', 'd1-error-compound-select-limit'),
      diag('x-data-stats-query', 'statement-1'),
      diag('x-data-stats-query', 'd1-error-no-such-table'),
      diag('x-data-stats-query', 'statement-26'),
      diag('x-data-stats-query', 'statement-2'),
      diag('x-data-stats-query', 'statement-3'),
      diag('x-data-stats-query', 'statement-4'),
      diag('x-data-stats-query', 'statement-5'),
      diag('x-data-stats-query', 'd1-http-400'),
    ]);
  });
  it('names the reason of each failure that has no class, so statements of different reasons stay apart', async () => {
    const { error, calls } = await run(
      createSqliteD1Fixture(),
      {},
      {
        queryResponse: (index) => {
          if (index === 2) return json([{ results: [], success: true }]);
          if (index === 4) throw new Error('network down');
          return undefined;
        },
      },
    );
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(rowCount);
    expect(xDataStatsFailureLines(error)).toEqual([
      diag('x-data-stats-query', 'result-invalid'),
      diag('x-data-stats-query', 'statement-3'),
      diag('x-data-stats-query', 'd1-request'),
      diag('x-data-stats-query', 'statement-5'),
      diag('x-data-stats-query', 'result-invalid'),
    ]);
  });
  it('stops sending statements after api-forbidden and keeps sending after other failures', async () => {
    const forbidden = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === 1 ? new Response('{"errors":[]}', { status: 403 }) : undefined) },
    );
    expect(forbidden.calls.filter((call) => call.method === 'POST')).toHaveLength(2);
    expect(xDataStatsFailureLines(forbidden.error).at(-1)).toBe(diag('x-data-stats-query', 'api-forbidden'));
    const other = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === 1 ? new Response('{"errors":[]}', { status: 500 }) : undefined) },
    );
    expect(other.calls.filter((call) => call.method === 'POST')).toHaveLength(rowCount);
  });
  it('names a statement whose result is invalid', async () => {
    const { notices, error } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === 0 ? json([{ results: [], success: true }]) : undefined) },
    );
    expect(notices).toHaveLength(rowCount);
    expect(xDataStatsFailureLines(error)).toEqual([
      diag('x-data-stats-query', 'result-invalid'),
      diag('x-data-stats-query', 'statement-1'),
      diag('x-data-stats-query', 'result-invalid'),
    ]);
  });
  it('stops sending statements once the request is aborted', async () => {
    const controller = new AbortController();
    const { calls, fetchRequest } = fakeFetch(createSqliteD1Fixture(), {
      queryResponse: (index) => {
        if (index === 3) controller.abort();
        return undefined;
      },
    });
    const notices: string[] = [];
    let error: unknown;
    try {
      await xDataStats({
        env: env(),
        signal: controller.signal,
        fetchRequest,
        notice: (line) => notices.push(line),
        output: () => {},
        now,
        sleep: async () => {},
      });
    } catch (caught) {
      error = caught;
    }
    expect(calls.filter((call) => call.method === 'POST').length).toBeLessThan(rowCount);
    expect(xDataStatsFailureLines(error).at(-1)).toBe(diag('x-data-stats-query', 'aborted'));
    expect(notices.length).toBeGreaterThan(1);
  });
});

describe('x-data-stats pacing and overload', () => {
  const rowCount = xDataTargets.length;
  const overloaded = () =>
    new Response(
      '{"success":false,"errors":[{"code":7429,"message":"D1 DB is overloaded. Too many resources consumed within a 10 second window"}]}',
      { status: 429 },
    );
  const posts = (calls: Array<{ method: string }>) => calls.filter((call) => call.method === 'POST');

  it('waits 10 seconds plus the duration of the previous statement, up to 30 seconds', () => {
    expect(statementGapMs(null)).toBe(10_000);
    expect(statementGapMs(0)).toBe(10_000);
    expect(statementGapMs(7_700)).toBe(17_700);
    expect(statementGapMs(20_000)).toBe(30_000);
    expect(statementGapMs(120_000)).toBe(30_000);
  });
  it('sleeps between statements by the duration that D1 reported for the previous one', async () => {
    const durations = (index: number) => (index === 0 ? 7_700 : index === 1 ? 45_000 : undefined);
    const { sleeps, error, calls } = await run(createSqliteD1Fixture(), {}, {
      queryResponse: (index) => {
        const duration = durations(index);
        if (duration === undefined) return undefined;
        const target = xDataTargets[index];
        return json([{ results: [{ target, n: 0 }], success: true, meta: { duration } }]);
      },
    });
    expect(error).toBeUndefined();
    expect(posts(calls)).toHaveLength(rowCount);
    expect(sleeps).toHaveLength(rowCount - 1);
    expect(sleeps.slice(0, 3)).toEqual([17_700, 30_000, 10_000]);
    expect(sleeps.slice(2).every((ms) => ms === 10_000)).toBe(true);
  });
  it('sleeps 10 seconds when D1 reported no duration, and never before the first statement', async () => {
    const { sleeps } = await run(createSqliteD1Fixture());
    expect(sleeps).toEqual(Array.from({ length: rowCount - 1 }, () => 10_000));
  });
  it('waits 15 seconds and sends the same statement again after a 429, then goes on', async () => {
    const { queries, sleeps, error, outputs } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === 1 ? overloaded() : undefined) },
    );
    expect(error).toBeUndefined();
    expect(queries).toHaveLength(rowCount + 1);
    expect(queries[1]).toBe(xDataStatements[1]);
    expect(queries[2]).toBe(xDataStatements[1]);
    expect(sleeps.slice(0, 3)).toEqual([10_000, 15_000, 10_000]);
    expect(JSON.parse(outputs[0]).rows).toHaveLength(rowCount);
  });
  it('waits 15, 30 and 60 seconds for the three retries and succeeds on the last one', async () => {
    const { queries, sleeps, error } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index >= 1 && index <= 3 ? overloaded() : undefined) },
    );
    expect(error).toBeUndefined();
    expect(queries).toHaveLength(rowCount + 3);
    expect(sleeps.slice(0, 4)).toEqual([10_000, 15_000, 30_000, 60_000]);
  });
  it('stops sending after three retries still get 429, and names the statement and the class', async () => {
    const { queries, sleeps, error, notices, outputs } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index >= 1 ? overloaded() : undefined) },
    );
    expect(queries).toHaveLength(5);
    expect(queries.slice(1)).toEqual(Array.from({ length: 4 }, () => xDataStatements[1]));
    expect(sleeps).toEqual([10_000, 15_000, 30_000, 60_000]);
    expect(outputs).toEqual([]);
    expect(notices).toHaveLength(2);
    expect(xDataStatsFailureLines(error)).toEqual([
      diag('x-data-stats-query', 'd1-error-overloaded'),
      diag('x-data-stats-query', 'statement-2'),
      diag('x-data-stats-query', 'd1-http-429'),
    ]);
  });
  it('does not retry a failure other than 429', async () => {
    const { queries } = await run(
      createSqliteD1Fixture(),
      {},
      { queryResponse: (index) => (index === 1 ? new Response('{"errors":[]}', { status: 500 }) : undefined) },
    );
    expect(queries).toHaveLength(rowCount);
  });
  it('stops waiting and sending once the request is aborted during a wait', async () => {
    const controller = new AbortController();
    const { calls, fetchRequest } = fakeFetch(createSqliteD1Fixture());
    const sleeps: number[] = [];
    let error: unknown;
    try {
      await xDataStats({
        env: env(),
        signal: controller.signal,
        fetchRequest,
        notice: () => {},
        output: () => {},
        now,
        sleep: async (ms: number) => {
          sleeps.push(ms);
          if (sleeps.length === 2) controller.abort();
        },
      });
    } catch (caught) {
      error = caught;
    }
    expect(posts(calls)).toHaveLength(2);
    expect(sleeps).toHaveLength(2);
    expect(xDataStatsFailureLines(error).at(-1)).toBe(diag('x-data-stats-query', 'aborted'));
  });
  it('wakes the default sleep as soon as the signal aborts', async () => {
    const controller = new AbortController();
    const { calls, fetchRequest } = fakeFetch(createSqliteD1Fixture());
    setTimeout(() => controller.abort(), 50);
    const startedAt = Date.now();
    let error: unknown;
    try {
      await xDataStats({
        env: env(),
        signal: controller.signal,
        fetchRequest,
        notice: () => {},
        output: () => {},
        now,
      });
    } catch (caught) {
      error = caught;
    }
    expect(Date.now() - startedAt).toBeLessThan(5_000);
    expect(posts(calls)).toHaveLength(1);
    expect(xDataStatsFailureLines(error).at(-1)).toBe(diag('x-data-stats-query', 'aborted'));
  });
});
