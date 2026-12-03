import { lstat, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { runMigrationCommand } from '../migration-command.mjs';
import { createFixtureDirectory } from './fixtureTemp.js';
it.each([0, 1])('captures bounded private diagnostics before command exit %s settles', async code => {
  const root = await createFixtureDirectory('iori-private-log-');
  try {
    const operation = runMigrationCommand(process.execPath, [
      '-e',
      `process.stdout.write('fixture private stdout'); process.stderr.write('fixture private stderr'); process.exitCode=${code}`,
    ], {
      cwd: process.cwd(),
      env: { ...process.env, IORI_PRIVATE_LOG_DIRECTORY: root },
      timeout: 10_000,
      maxBuffer: 100_000,
    });
    if (code) await expect(operation).rejects.toThrow('Migration command failed');
    else await operation;
    const files = await readdir(root);
    expect(files).toHaveLength(1);
    const path = join(root, files[0]!);
    expect((await lstat(path)).mode & 0o777).toBe(0o600);
    expect(await readFile(path, 'utf8')).toContain('fixture private stdout');
    expect(await readFile(path, 'utf8')).toContain('fixture private stderr');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

const failureOf = async (program: string, args: string[]) => {
  try {
    await runMigrationCommand(program, args, {
      cwd: process.cwd(),
      env: process.env,
      timeout: 10_000,
      maxBuffer: 100_000,
      captureOutput: async () => {},
    });
  } catch (error) {
    return error as Error & { exitCode?: number | null; signal?: string | null; spawnFailed?: boolean };
  }
  throw new Error('expected the command to fail');
};
it('attaches the exit code to the failure without changing its message', async () => {
  const failure = await failureOf(process.execPath, ['-e', 'process.exitCode=3']);
  expect(failure.message).toBe('Migration command failed; outcome may be uncertain.');
  expect(failure.exitCode).toBe(3);
  expect(failure.signal).toBeNull();
});
it('marks a command that could not be spawned', async () => {
  const failure = await failureOf('iori-command-that-does-not-exist', []);
  expect(failure.message).toBe('Migration command failed; outcome may be uncertain.');
  expect(failure.spawnFailed).toBe(true);
});
