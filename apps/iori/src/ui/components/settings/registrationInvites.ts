import { isMastodonApiError, type RegistrationInviteStatus, type RegistrationMode } from '../../api/mastodonClient.ts';

export type InviteFailure = 'used' | 'notFound' | 'forbidden' | 'failed';

export const classifyInviteFailure = (error: unknown): InviteFailure => {
  if (!isMastodonApiError(error)) return 'failed';
  if (error.status === 409 && error.message === 'invite_used') return 'used';
  if (error.status === 404) return 'notFound';
  if (error.status === 403) return 'forbidden';
  return 'failed';
};

export const inviteStatusLabel = (status: RegistrationInviteStatus, usedByUsername: string | null): string => {
  switch (status) {
    case 'active':
      return '有効';
    case 'used':
      return usedByUsername === null ? '使用済み' : `使用済み（@${usedByUsername}）`;
    case 'expired':
      return '期限切れ';
    case 'revoked':
      return '取り消し済み';
  }
};

export const canRevokeInvite = (status: RegistrationInviteStatus): boolean => status === 'active';

export const formatInviteDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

export const shouldNoteInviteUnavailable = (mode: RegistrationMode | undefined): boolean =>
  mode !== undefined && mode !== 'invite';
