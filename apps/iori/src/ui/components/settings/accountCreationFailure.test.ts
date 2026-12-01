import { describe, expect, it } from 'vitest';

import { toApiError } from '../../api/mastodonClient.ts';
import { classifyAccountCreationFailure } from './accountCreationFailure.ts';

const failureOf = async (status: number, body: unknown) =>
  classifyAccountCreationFailure(await toApiError(Response.json(body, { status })));

describe('classifyAccountCreationFailure', () => {
  it('ユーザー名の重複の 409 は、ユーザー名が使われているものとして扱う', async () => {
    expect(await failureOf(409, { error: 'username_taken' })).toBe('usernameTaken');
  });

  it('登録を受け付けていない 409 は、ユーザー名の重複として扱わない', async () => {
    expect(await failureOf(409, { error: 'registration_closed' })).toBe('failed');
  });

  it('入力不正の 422 は、入力の形式の誤りとして扱う', async () => {
    expect(await failureOf(422, { error: 'validation_failed' })).toBe('invalidInput');
  });

  it('権限がない 403 は、作成できなかったものとして扱う', async () => {
    expect(await failureOf(403, { error: 'forbidden' })).toBe('failed');
  });

  it('通信の失敗など API のエラーでないものは、作成できなかったものとして扱う', () => {
    expect(classifyAccountCreationFailure(new TypeError('Failed to fetch'))).toBe('failed');
  });
});
