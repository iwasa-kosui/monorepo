import { isMastodonApiError } from '../../api/mastodonClient.ts';

export type BlockedInboxDomainFailure = 'alreadyBlocked' | 'invalidDomain' | 'notFound' | 'forbidden' | 'failed';

export const classifyBlockedInboxDomainFailure = (error: unknown): BlockedInboxDomainFailure => {
  if (!isMastodonApiError(error)) return 'failed';
  if (error.status === 409 && error.message === 'domain_already_blocked') return 'alreadyBlocked';
  if (error.status === 422) return 'invalidDomain';
  if (error.status === 404) return 'notFound';
  if (error.status === 403) return 'forbidden';
  return 'failed';
};
