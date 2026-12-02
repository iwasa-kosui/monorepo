import type { Translator } from '../../../i18n/translator.ts';
import { isMastodonApiError, type RegistrationInviteStatus, type RegistrationMode } from '../../api/mastodonClient.ts';

export type InviteFailure = 'used' | 'notFound' | 'forbidden' | 'failed';

export const classifyInviteFailure = (error: unknown): InviteFailure => {
  if (!isMastodonApiError(error)) return 'failed';
  if (error.status === 409 && error.message === 'invite_used') return 'used';
  if (error.status === 404) return 'notFound';
  if (error.status === 403) return 'forbidden';
  return 'failed';
};

export const inviteStatusLabel = (
  t: Translator,
  status: RegistrationInviteStatus,
  usedByUsername: string | null,
): string => {
  switch (status) {
    case 'active':
      return t('registrationSettings.statusActive');
    case 'used':
      return usedByUsername === null
        ? t('registrationSettings.statusUsed')
        : t('registrationSettings.statusUsedBy', { username: usedByUsername });
    case 'expired':
      return t('registrationSettings.statusExpired');
    case 'revoked':
      return t('registrationSettings.statusRevoked');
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
