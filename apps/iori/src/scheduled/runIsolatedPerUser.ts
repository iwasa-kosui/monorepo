import type { Result } from '@iwasa-kosui/result';

import type { UserId } from '../domain/user/userId.ts';

export const runIsolatedPerUser = async <T>(
  label: string,
  userId: UserId,
  run: () => PromiseLike<Result<T, Readonly<{ message: string }>>>,
): Promise<T | undefined> => {
  try {
    const result = await run();
    if (result.ok) return result.val;
    console.warn(`${label} failed.`, { userId, error: result.err.message });
  } catch (error) {
    console.warn(`${label} failed.`, { userId, error });
  }
  return undefined;
};
