import { describe, expect, it } from 'vitest';

import { createTranslator } from '../../../i18n/translator.ts';
import { toApiError } from '../../api/mastodonClient.ts';
import {
  canRevokeInvite,
  classifyInviteFailure,
  formatInviteDate,
  inviteStatusLabel,
  shouldNoteInviteUnavailable,
} from './registrationInvites.ts';

const t = createTranslator('ja');

const failureOf = async (status: number, body: unknown) =>
  classifyInviteFailure(await toApiError(Response.json(body, { status })));

describe('classifyInviteFailure', () => {
  it('使用済みの 409 は、取り消せないものとして扱う', async () => {
    expect(await failureOf(409, { error: 'invite_used' })).toBe('used');
  });

  it('存在しない 404 は、見つからないものとして扱う', async () => {
    expect(await failureOf(404, { error: 'invite_not_found' })).toBe('notFound');
  });

  it('管理者でない 403 は、権限がないものとして扱う', async () => {
    expect(await failureOf(403, { error: 'Forbidden' })).toBe('forbidden');
  });

  it('invite_used 以外の 409 や 500 は、操作できなかったものとして扱う', async () => {
    expect(await failureOf(409, { error: 'other' })).toBe('failed');
    expect(await failureOf(500, { error: 'boom' })).toBe('failed');
  });

  it('通信の失敗など API のエラーでないものは、操作できなかったものとして扱う', () => {
    expect(classifyInviteFailure(new TypeError('Failed to fetch'))).toBe('failed');
  });
});

describe('inviteStatusLabel', () => {
  it('使用済みには、使った人のユーザー名を添える', () => {
    expect(inviteStatusLabel(t, 'used', 'alice')).toBe('使用済み（@alice）');
  });

  it('使った人が分からない使用済みは、ユーザー名なしで表示する', () => {
    expect(inviteStatusLabel(t, 'used', null)).toBe('使用済み');
  });

  it('有効、期限切れ、取り消し済みを日本語にする', () => {
    expect([
      inviteStatusLabel(t, 'active', null),
      inviteStatusLabel(t, 'expired', null),
      inviteStatusLabel(t, 'revoked', null),
    ]).toEqual(['有効', '期限切れ', '取り消し済み']);
  });
});

describe('canRevokeInvite', () => {
  it('有効な招待だけ取り消せる', () => {
    expect(
      (['active', 'used', 'expired', 'revoked'] as const).map((status) => canRevokeInvite(status)),
    ).toEqual([true, false, false, false]);
  });
});

describe('shouldNoteInviteUnavailable', () => {
  it('登録方式が分かっていて招待制でないときだけ、注意を出す', () => {
    expect([
      shouldNoteInviteUnavailable(undefined),
      shouldNoteInviteUnavailable('invite'),
      shouldNoteInviteUnavailable('open'),
      shouldNoteInviteUnavailable('admin_created'),
    ]).toEqual([false, false, true, true]);
  });
});

describe('formatInviteDate', () => {
  it('日時として読めない文字列は、そのまま返す', () => {
    expect(formatInviteDate('not-a-date')).toBe('not-a-date');
  });
});
