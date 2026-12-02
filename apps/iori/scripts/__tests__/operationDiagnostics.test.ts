import { expect, it } from 'vitest';

import { assertWorkflowOutput } from '../assert-workflow-output.mjs';
import { OPERATION_STAGES, operationFailureLines } from '../operation-diagnostics.mjs';

const publicLine =
  /^IORI_DIAG stage=[a-z-]{1,24} program=(?:node|none) exit=(?:\d{1,3}|none) signal=(?:[A-Z0-9]{1,12}|none) reason=[a-z0-9-]{1,40}$/;
const operationLine = (stage: string, reason: string) =>
  `IORI_DIAG stage=${stage} program=none exit=none signal=none reason=${reason}`;
const operationFailure = (reason?: string, details?: unknown, message = 'fixture-secret-message') =>
  Object.assign(
    new Error(message),
    reason === undefined && details === undefined
      ? {}
      : { diagnostic: { ...(reason === undefined ? {} : { reason }), ...(details === undefined ? {} : { details }) } },
  );
it('keeps every operation stage line within the public relay pattern and the workflow output check', () => {
  for (const stage of [...OPERATION_STAGES, 'unclassified']) {
    const [line] = operationFailureLines(stage, operationFailure('state-mismatch'));
    expect(line).toBe(operationLine(stage, 'state-mismatch'));
    expect(line).toMatch(publicLine);
    expect(assertWorkflowOutput(line!)).toEqual([]);
  }
});
it('drops details outside the allowed vocabulary', () => {
  const lines = operationFailureLines(
    'deploy-worker-migrate',
    operationFailure('mismatch', ['https://secret.invalid', 'Resource D1', 7, null, 'resource-d1']),
  );
  expect(lines).toEqual([
    operationLine('deploy-worker-migrate', 'resource-d1'),
    operationLine('deploy-worker-migrate', 'mismatch'),
  ]);
  expect(operationFailureLines('deploy-worker-migrate', operationFailure('mismatch', 'resource-d1'))).toEqual([
    operationLine('deploy-worker-migrate', 'mismatch'),
  ]);
});
it('classifies by diagnostic reason, then abort names, then unclassified', () => {
  expect(operationFailureLines('deploy-worker-resolve', operationFailure('state-mismatch'))).toEqual([
    operationLine('deploy-worker-resolve', 'state-mismatch'),
  ]);
  expect(operationFailureLines('deploy-worker-resolve', operationFailure('https://secret.invalid'))).toEqual([
    operationLine('deploy-worker-resolve', 'unclassified'),
  ]);
  for (const name of ['AbortError', 'TimeoutError']) {
    expect(operationFailureLines('deploy-worker-resolve', Object.assign(new Error('x'), { name }))).toEqual([
      operationLine('deploy-worker-resolve', 'aborted'),
    ]);
  }
  expect(operationFailureLines('deploy-worker-resolve', new Error('x'))).toEqual([
    operationLine('deploy-worker-resolve', 'unclassified'),
  ]);
  expect(operationFailureLines('deploy-worker-resolve', undefined)).toEqual([
    operationLine('deploy-worker-resolve', 'unclassified'),
  ]);
  expect(operationFailureLines('deploy-worker-resolve', 'text')).toEqual([
    operationLine('deploy-worker-resolve', 'unclassified'),
  ]);
});
it('uses stage=unclassified for a stage outside the vocabulary', () => {
  for (const stage of ['unknown', undefined, 'prepare-inputs', 'https://secret.invalid']) {
    expect(operationFailureLines(stage, operationFailure('mismatch'))).toEqual([
      operationLine('unclassified', 'mismatch'),
    ]);
  }
});
