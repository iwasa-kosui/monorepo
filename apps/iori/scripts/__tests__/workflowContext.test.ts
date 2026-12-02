import { lstat, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { createWorkflowDirectory, parseWorkflowInvocation, writePrivateValue } from '../workflow-context.mjs';

const env = {
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_SHA: 'a'.repeat(40),
  MAIN_SHA: 'a'.repeat(40),
  IORI_MIGRATION_MAIN_SHA: 'a'.repeat(40),
  IORI_MIGRATION_RUN_ID: 'fixture',
  IORI_ENVIRONMENT: 'staging',
  IORI_GENERATION: 'fixture01',
  IORI_OPERATION: 'deploy-worker',
};
const operationEnv = (operation: string) =>
  operation === 'put-bluesky-secrets'
    ? { ...env, IORI_ENVIRONMENT: 'production' }
    : env;
it.each(['put-bluesky-secrets'])('accepts %s only for production', operation => {
  const invocation = { ...env, IORI_OPERATION: operation };
  expect(parseWorkflowInvocation({ ...invocation, IORI_ENVIRONMENT: 'production' })).toMatchObject({
    operation,
    environment: 'production',
  });
  for (const environment of ['staging', 'development']) {
    expect(() => parseWorkflowInvocation({ ...invocation, IORI_ENVIRONMENT: environment })).toThrow(
      'Protected workflow invocation is invalid.',
    );
  }
});
it('accepts x-data-stats only for production with a generation and without a run ID', () => {
  const invocation = {
    ...env,
    IORI_OPERATION: 'x-data-stats',
    IORI_ENVIRONMENT: 'production',
    IORI_MIGRATION_RUN_ID: '',
  };
  expect(parseWorkflowInvocation(invocation)).toMatchObject({ operation: 'x-data-stats', environment: 'production' });
  expect(() => parseWorkflowInvocation({ ...invocation, IORI_ENVIRONMENT: 'staging' })).toThrow(
    'Protected workflow invocation is invalid.',
  );
  expect(() => parseWorkflowInvocation({ ...invocation, IORI_GENERATION: '' })).toThrow(
    'Protected workflow invocation is invalid.',
  );
  expect(() => parseWorkflowInvocation({ ...invocation, IORI_MIGRATION_RUN_ID: 'fixture' })).toThrow(
    'Protected workflow invocation is invalid.',
  );
  expect(() => parseWorkflowInvocation({ ...invocation, IORI_MIGRATION_MAIN_SHA: 'b'.repeat(40) })).toThrow(
    'Protected workflow invocation is invalid.',
  );
  expect(() => parseWorkflowInvocation({ ...invocation, GITHUB_SHA: 'b'.repeat(40) })).toThrow(
    'Protected workflow invocation is invalid.',
  );
});
it('binds protected invocation to reviewed main and separates maintenance code from immutable migration SHA', () => {
  expect(parseWorkflowInvocation(env)).toMatchObject({ codeSha: env.MAIN_SHA, migrationSha: env.MAIN_SHA });
  expect(() => parseWorkflowInvocation({ ...env, GITHUB_REF: 'refs/heads/feature' })).toThrow();
  expect(() => parseWorkflowInvocation({ ...env, IORI_MIGRATION_RUN_ID: '../bad' })).toThrow();
  expect(parseWorkflowInvocation({ ...env, IORI_MIGRATION_MAIN_SHA: 'b'.repeat(40) }))
    .toMatchObject({ migrationSha: 'b'.repeat(40), codeSha: env.MAIN_SHA });
  expect(() => parseWorkflowInvocation({ ...env, IORI_OPERATION: 'replace-queue-consumer' })).toThrow(
    'Maintenance operation requires a separate review.',
  );
});
it('rejects a migration SHA that is not 40 hexadecimal digits', () => {
  for (const sha of ['b'.repeat(39), 'b'.repeat(41), 'B'.repeat(40), 'g'.repeat(40)]) {
    expect(() => parseWorkflowInvocation({ ...env, IORI_MIGRATION_MAIN_SHA: sha })).toThrow(
      'Protected workflow invocation is invalid.',
    );
  }
});
it.each([
  'prepare-target',
  'estimate-source',
  'rehearse-migration',
  'purge-rehearsal-target',
  'migrate-data',
  'verify-import',
  'cutover-route',
  'adopt-cutover-state',
])('rejects the removed migration operation %s', operation => {
  expect(() => parseWorkflowInvocation({ ...env, IORI_OPERATION: operation })).toThrow(
    'Protected workflow invocation is invalid.',
  );
});
it.each(['deploy-worker', 'put-worker-secrets', 'put-bluesky-secrets'])(
  'rejects an empty or missing generation and run ID for %s',
  operation => {
    const invocation = { ...operationEnv(operation), IORI_OPERATION: operation };
    expect(parseWorkflowInvocation(invocation)).toMatchObject({ operation });
    for (const key of ['IORI_GENERATION', 'IORI_MIGRATION_RUN_ID'] as const) {
      for (const empty of ['', undefined]) {
        expect(() => parseWorkflowInvocation({ ...invocation, [key]: empty })).toThrow(
          'Protected workflow invocation is invalid.',
        );
      }
    }
  },
);
const pushIdentity = {
  environment: 'production',
  generation: 'prd20261102a',
  mainSha: 'c'.repeat(40),
  runId: 'prd20261102a-20261102a',
  hostname: 'iori.example.invalid',
  workerHostname: 'iori-production-prd20261102a.example.workers.dev',
  smoke: { username: 'smoke', uploadFilename: 'x.png', articleId: 'y' },
};
const pushEnv = {
  GITHUB_EVENT_NAME: 'push',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_SHA: 'a'.repeat(40),
  MAIN_SHA: 'a'.repeat(40),
  IORI_ENVIRONMENT: 'production',
  IORI_OPERATION: 'deploy-worker',
  IORI_ADMISSION_IDENTITY: JSON.stringify(pushIdentity),
};
it('builds the deploy-worker inputs of a main push from the admission identity', () => {
  expect(parseWorkflowInvocation(pushEnv)).toEqual({
    operation: 'deploy-worker',
    codeSha: 'a'.repeat(40),
    migrationSha: 'c'.repeat(40),
    environment: 'production',
    generation: 'prd20261102a',
    runId: 'prd20261102a-20261102a',
  });
  expect(parseWorkflowInvocation({
    ...pushEnv,
    IORI_GENERATION: 'prd20261102a',
    IORI_MIGRATION_RUN_ID: 'prd20261102a-20261102a',
    IORI_MIGRATION_MAIN_SHA: 'c'.repeat(40),
  })).toMatchObject({ generation: 'prd20261102a' });
});
it('checks only the event, ref, SHA and operation of a push while the identity is deferred', () => {
  const { IORI_ADMISSION_IDENTITY: _identity, ...withoutIdentity } = pushEnv;
  expect(parseWorkflowInvocation(withoutIdentity, { deferIdentity: true })).toMatchObject({
    operation: 'deploy-worker',
    codeSha: 'a'.repeat(40),
  });
  expect(() => parseWorkflowInvocation(withoutIdentity)).toThrow('Protected workflow invocation is invalid.');
  expect(() =>
    parseWorkflowInvocation({ ...withoutIdentity, IORI_OPERATION: 'put-worker-secrets' }, { deferIdentity: true })
  )
    .toThrow('Protected workflow invocation is invalid.');
});
it.each([
  'put-worker-secrets',
  'put-bluesky-secrets',
  'delete-rehearsal-d1',
  '',
])(
  'rejects a main push for the operation %j',
  operation => {
    expect(() => parseWorkflowInvocation({ ...pushEnv, IORI_OPERATION: operation })).toThrow(
      'Protected workflow invocation is invalid.',
    );
  },
);
it('rejects a push with a wrong ref, SHA, environment or conflicting inputs', () => {
  const invalid = [
    { GITHUB_REF: 'refs/heads/feature' },
    { GITHUB_SHA: 'b'.repeat(40) },
    { MAIN_SHA: '' },
    { IORI_ENVIRONMENT: 'staging' },
    { IORI_ENVIRONMENT: '' },
    { IORI_GENERATION: 'other2026110' },
    { IORI_MIGRATION_RUN_ID: 'other' },
    { IORI_MIGRATION_MAIN_SHA: 'd'.repeat(40) },
  ];
  for (const given of invalid) {
    expect(() => parseWorkflowInvocation({ ...pushEnv, ...given })).toThrow(
      'Protected workflow invocation is invalid.',
    );
  }
  expect(() => parseWorkflowInvocation({ ...pushEnv, IORI_OPERATION: 'replace-queue-consumer' })).toThrow(
    'Maintenance operation requires a separate review.',
  );
});
it('rejects a push when the admission identity is missing, malformed or not for production', () => {
  const identities = [
    undefined,
    '',
    'not json',
    'null',
    '[]',
    JSON.stringify({ ...pushIdentity, environment: 'staging' }),
    JSON.stringify({ ...pushIdentity, generation: 'Upper_Case' }),
    JSON.stringify({ ...pushIdentity, generation: undefined }),
    JSON.stringify({ ...pushIdentity, runId: '../bad' }),
    JSON.stringify({ ...pushIdentity, runId: undefined }),
    JSON.stringify({ ...pushIdentity, mainSha: 'c'.repeat(39) }),
    JSON.stringify({ ...pushIdentity, mainSha: undefined }),
  ];
  for (const identity of identities) {
    expect(() => parseWorkflowInvocation({ ...pushEnv, IORI_ADMISSION_IDENTITY: identity })).toThrow(
      'Protected workflow invocation is invalid.',
    );
  }
});
it('rejects an event other than workflow_dispatch and push even with an admission identity', () => {
  expect(() =>
    parseWorkflowInvocation({
      ...env,
      IORI_OPERATION: 'deploy-worker',
      GITHUB_EVENT_NAME: 'schedule',
      IORI_ADMISSION_IDENTITY: pushEnv.IORI_ADMISSION_IDENTITY,
    })
  ).toThrow('Protected workflow invocation is invalid.');
});
it('creates fresh private directories and exclusive values without overwriting input files', async () => {
  const runnerTemp = await mkdtemp(join(tmpdir(), 'iori-workflow-fixture-'));
  try {
    const result = await createWorkflowDirectory(runnerTemp);
    expect((await lstat(result.base)).mode & 0o777).toBe(0o700);
    await writePrivateValue(result.keys, 'public.pem', 'synthetic-public');
    expect((await lstat(join(result.keys, 'public.pem'))).mode & 0o777).toBe(0o600);
    await expect(writePrivateValue(result.keys, 'public.pem', 'replacement')).rejects.toThrow();
    expect(await readFile(join(result.keys, 'public.pem'), 'utf8')).toBe('synthetic-public');
    await expect(writePrivateValue(result.keys, '../escape', 'value')).rejects.toThrow();
    await writeFile(join(runnerTemp, 'file'), 'x');
    await expect(createWorkflowDirectory(join(runnerTemp, 'file'))).rejects.toThrow();
  } finally {
    await rm(runnerTemp, { recursive: true, force: true });
  }
});
