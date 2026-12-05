import { describe, expect, it } from 'vitest';

import { toApiError } from '../../api/mastodonClient.ts';
import { classifyBlockedInboxDomainFailure } from './blockedInboxDomainFailure.ts';

const failureOf = async (status: number, body: unknown) =>
  classifyBlockedInboxDomainFailure(await toApiError(Response.json(body, { status })));

describe('classifyBlockedInboxDomainFailure', () => {
  it('追加済みのドメインの 409 は、追加済みとして扱う', async () => {
    expect(await failureOf(409, { error: 'domain_already_blocked' })).toBe('alreadyBlocked');
  });

  it('別の理由の 409 は、追加済みとして扱わない', async () => {
    expect(await failureOf(409, { error: 'other' })).toBe('failed');
  });

  it('入力不正の 422 は、ドメイン名の誤りとして扱う', async () => {
    expect(await failureOf(422, { error: 'Validation failed: domain' })).toBe('invalidDomain');
  });

  it('見つからない 404 と、権限のない 403 を区別する', async () => {
    expect(await failureOf(404, { error: 'domain_not_found' })).toBe('notFound');
    expect(await failureOf(403, { error: 'Forbidden' })).toBe('forbidden');
  });

  it('通信の失敗など API のエラーでないものは、失敗として扱う', () => {
    expect(classifyBlockedInboxDomainFailure(new TypeError('Failed to fetch'))).toBe('failed');
  });
});
