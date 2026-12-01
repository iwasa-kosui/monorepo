import { isMastodonApiError } from '../../api/mastodonClient.ts';

export type AccountCreationFailure = 'usernameTaken' | 'invalidInput' | 'failed';

export const classifyAccountCreationFailure = (error: unknown): AccountCreationFailure => {
  if (!isMastodonApiError(error)) return 'failed';
  if (error.status === 409 && error.message === 'username_taken') return 'usernameTaken';
  if (error.status === 422) return 'invalidInput';
  return 'failed';
};
