import { useEffect, useState } from 'hono/jsx';

import type { PlainMessageKey, Translator } from '../../../i18n/translator.ts';
import { readTranslator } from '../../api/instanceSettings.ts';
import {
  createAccountByAdmin,
  fetchInvites,
  fetchRegistrationMode,
  issueInvite,
  type RegistrationInvite,
  type RegistrationMode,
  revokeInvite,
  saveRegistrationMode,
} from '../../api/mastodonClient.ts';
import { type AccountCreationFailure, classifyAccountCreationFailure } from './accountCreationFailure.ts';
import {
  canRevokeInvite,
  classifyInviteFailure,
  formatInviteDate,
  type InviteFailure,
  inviteStatusLabel,
  shouldNoteInviteUnavailable,
} from './registrationInvites.ts';
import { SettingsSection } from './SettingsSection.tsx';

const registrationModes: readonly Readonly<
  { value: RegistrationMode; label: PlainMessageKey; description: PlainMessageKey }
>[] = [
  {
    value: 'invite',
    label: 'registrationSettings.modeInvite',
    description: 'registrationSettings.modeInviteDescription',
  },
  {
    value: 'admin_created',
    label: 'registrationSettings.modeAdminCreated',
    description: 'registrationSettings.modeAdminCreatedDescription',
  },
  {
    value: 'open',
    label: 'registrationSettings.modeOpen',
    description: 'registrationSettings.modeOpenDescription',
  },
];

const accountCreationFailureKeys: Readonly<Record<AccountCreationFailure, PlainMessageKey>> = {
  usernameTaken: 'registrationSettings.usernameTaken',
  invalidInput: 'registrationSettings.invalidAccountInput',
  failed: 'registrationSettings.createFailed',
};

const inviteFailureKeys: Readonly<Record<InviteFailure, PlainMessageKey>> = {
  used: 'registrationSettings.inviteUsed',
  notFound: 'registrationSettings.inviteNotFound',
  forbidden: 'registrationSettings.inviteForbidden',
  failed: 'registrationSettings.inviteFailed',
};

const inputClass =
  'w-full px-4 py-2 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset';
const buttonClass =
  'px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]';

const valueOf = (event: Event): string => (event.target as HTMLInputElement).value;

type ModeProps = Readonly<{
  t: Translator;
  mode: RegistrationMode;
  loadFailed: boolean;
  isSaving: boolean;
  savedMessage: string | undefined;
  errorText: string | undefined;
  onChange: (mode: RegistrationMode) => void;
  onSave: () => void;
}>;

type ModeSectionProps = Readonly<{ onModeSettled: (mode: RegistrationMode) => void }>;

export const RegistrationModeSettingsView = (
  { t, mode, loadFailed, isSaving, savedMessage, errorText, onChange, onSave }: ModeProps,
) => (
  <SettingsSection id='registration' title={t('registrationSettings.title')}>
    <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
      {loadFailed && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
          {t('common.settingsLoadFailed')}
        </p>
      )}
      <div role='radiogroup' aria-label={t('registrationSettings.modeLabel')} class='space-y-3'>
        {registrationModes.map((option) => (
          <label key={option.value} class='flex items-start gap-2 cursor-pointer'>
            <input
              type='radio'
              name='registrationMode'
              value={option.value}
              checked={mode === option.value}
              onChange={() => onChange(option.value)}
              class='mt-1'
            />
            <span>
              <span class='block text-sm text-charcoal dark:text-white'>{t(option.label)}</span>
              <span class='block text-xs text-charcoal-light dark:text-gray-400'>{t(option.description)}</span>
            </span>
          </label>
        ))}
      </div>
      {errorText !== undefined && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
      )}
      {savedMessage !== undefined && <p role='status' class='text-sage-dark dark:text-sage text-sm'>{savedMessage}</p>}
      <div class='flex justify-end'>
        <button type='button' disabled={isSaving} onClick={onSave} class={buttonClass}>
          {isSaving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </div>
  </SettingsSection>
);

export const RegistrationModeSettingsSection = ({ onModeSettled }: ModeSectionProps) => {
  const t = readTranslator(document);
  const [mode, setMode] = useState<RegistrationMode>('invite');
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchRegistrationMode().then((loaded) => {
      setMode(loaded);
      onModeSettled(loaded);
    }, () => setLoadFailed(true));
  }, []);

  const handleChange = (next: RegistrationMode) => {
    setMode(next);
    setSavedMessage(undefined);
    setErrorText(undefined);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSavedMessage(undefined);
    setErrorText(undefined);
    try {
      const saved = await saveRegistrationMode(mode);
      setMode(saved);
      onModeSettled(saved);
      setSavedMessage(t('common.saved'));
    } catch {
      setErrorText(t('registrationSettings.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RegistrationModeSettingsView
      t={t}
      mode={mode}
      loadFailed={loadFailed}
      isSaving={isSaving}
      savedMessage={savedMessage}
      errorText={errorText}
      onChange={handleChange}
      onSave={handleSave}
    />
  );
};

type CreateAccountProps = Readonly<{
  t: Translator;
  username: string;
  password: string;
  isCreating: boolean;
  createdMessage: string | undefined;
  errorText: string | undefined;
  onUsernameInput: (value: string) => void;
  onPasswordInput: (value: string) => void;
  onSubmit: (e: Event) => void;
}>;

export const CreateAccountSettingsView = (
  { t, username, password, isCreating, createdMessage, errorText, onUsernameInput, onPasswordInput, onSubmit }:
    CreateAccountProps,
) => (
  <SettingsSection id='create-account' title={t('registrationSettings.createAccountTitle')}>
    <form
      onSubmit={onSubmit}
      class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'
    >
      <label class='block space-y-1'>
        <span class='text-sm text-charcoal-light dark:text-gray-400'>{t('registrationSettings.username')}</span>
        <input
          type='text'
          autocomplete='off'
          value={username}
          onInput={(e: Event) => onUsernameInput(valueOf(e))}
          required
          class={inputClass}
        />
      </label>
      <label class='block space-y-1'>
        <span class='text-sm text-charcoal-light dark:text-gray-400'>{t('registrationSettings.password')}</span>
        <input
          type='password'
          autocomplete='new-password'
          value={password}
          onInput={(e: Event) => onPasswordInput(valueOf(e))}
          required
          class={inputClass}
        />
      </label>
      {errorText !== undefined && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
      )}
      {createdMessage !== undefined && (
        <p role='status' class='text-sage-dark dark:text-sage text-sm'>{createdMessage}</p>
      )}
      <div class='flex justify-end'>
        <button type='submit' disabled={isCreating} class={buttonClass}>
          {isCreating ? t('registrationSettings.creating') : t('registrationSettings.create')}
        </button>
      </div>
    </form>
  </SettingsSection>
);

export const CreateAccountSettingsSection = () => {
  const t = readTranslator(document);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createdMessage, setCreatedMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (isCreating) return;
    setIsCreating(true);
    setCreatedMessage(undefined);
    setErrorText(undefined);
    try {
      const created = await createAccountByAdmin({ username, password });
      setCreatedMessage(t('registrationSettings.created', { username: created.username }));
      setUsername('');
      setPassword('');
    } catch (error) {
      setErrorText(t(accountCreationFailureKeys[classifyAccountCreationFailure(error)]));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <CreateAccountSettingsView
      t={t}
      username={username}
      password={password}
      isCreating={isCreating}
      createdMessage={createdMessage}
      errorText={errorText}
      onUsernameInput={setUsername}
      onPasswordInput={setPassword}
      onSubmit={handleSubmit}
    />
  );
};

type InvitesProps = Readonly<{
  t: Translator;
  registrationMode: RegistrationMode | undefined;
  invites: readonly RegistrationInvite[];
  loadFailed: boolean;
  isIssuing: boolean;
  issuedUrl: string | undefined;
  copyMessage: string | undefined;
  errorText: string | undefined;
  revokingId: string | undefined;
  onIssue: () => void;
  onCopy: () => void;
  onRevoke: (id: string) => void;
}>;

export const InvitesSettingsView = (
  {
    t,
    registrationMode,
    invites,
    loadFailed,
    isIssuing,
    issuedUrl,
    copyMessage,
    errorText,
    revokingId,
    onIssue,
    onCopy,
    onRevoke,
  }: InvitesProps,
) => (
  <SettingsSection id='invites' title={t('registrationSettings.invitesTitle')}>
    <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
      {shouldNoteInviteUnavailable(registrationMode) && (
        <p class='text-sm text-charcoal-light dark:text-gray-400'>
          {t('registrationSettings.invitesUnavailable')}
        </p>
      )}
      {loadFailed && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
          {t('registrationSettings.invitesLoadFailed')}
        </p>
      )}
      <div class='flex justify-end'>
        <button type='button' disabled={isIssuing} onClick={onIssue} class={buttonClass}>
          {isIssuing ? t('registrationSettings.issuing') : t('registrationSettings.issue')}
        </button>
      </div>
      {issuedUrl !== undefined && (
        <div class='space-y-2'>
          <div class='flex gap-2'>
            <input
              type='text'
              readOnly
              value={issuedUrl}
              aria-label={t('registrationSettings.inviteLinkLabel')}
              class={inputClass}
            />
            <button type='button' onClick={onCopy} class={`${buttonClass} shrink-0 whitespace-nowrap`}>
              {t('registrationSettings.copy')}
            </button>
          </div>
          <p class='text-xs text-charcoal-light dark:text-gray-400'>
            {t('registrationSettings.issuedNote')}
          </p>
          {copyMessage !== undefined && (
            <p role='status' class='text-sage-dark dark:text-sage text-sm'>{copyMessage}</p>
          )}
        </div>
      )}
      {errorText !== undefined && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
      )}
      {invites.length > 0 && (
        <ul class='space-y-2'>
          {invites.map((invite) => (
            <li
              key={invite.id}
              class='flex items-center justify-between gap-3 bg-warm-gray dark:bg-gray-700 rounded-clay p-3'
            >
              <span class='space-y-0.5'>
                <span class='block text-sm text-charcoal dark:text-white'>
                  {inviteStatusLabel(t, invite.status, invite.usedByUsername)}
                </span>
                <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                  {t('registrationSettings.issuedAt', { date: formatInviteDate(invite.createdAt) })}
                </span>
                <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                  {t('registrationSettings.expiresAt', { date: formatInviteDate(invite.expiresAt) })}
                </span>
              </span>
              {canRevokeInvite(invite.status) && (
                <button
                  type='button'
                  disabled={revokingId === invite.id}
                  onClick={() => onRevoke(invite.id)}
                  class={buttonClass}
                >
                  {t('registrationSettings.revoke')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  </SettingsSection>
);

type InvitesSectionProps = Readonly<{ registrationMode: RegistrationMode | undefined }>;

export const InvitesSettingsSection = ({ registrationMode }: InvitesSectionProps) => {
  const t = readTranslator(document);
  const [invites, setInvites] = useState<readonly RegistrationInvite[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);
  const [issuedUrl, setIssuedUrl] = useState<string | undefined>(undefined);
  const [copyMessage, setCopyMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);
  const [revokingId, setRevokingId] = useState<string | undefined>(undefined);

  const reload = async () => {
    try {
      setInvites(await fetchInvites());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const handleIssue = async () => {
    if (isIssuing) return;
    setIsIssuing(true);
    setCopyMessage(undefined);
    setErrorText(undefined);
    try {
      setIssuedUrl((await issueInvite()).url);
      await reload();
    } catch (error) {
      setErrorText(t(inviteFailureKeys[classifyInviteFailure(error)]));
    } finally {
      setIsIssuing(false);
    }
  };

  const handleCopy = async () => {
    if (issuedUrl === undefined) return;
    try {
      await navigator.clipboard.writeText(issuedUrl);
      setCopyMessage(t('registrationSettings.copied'));
    } catch {
      setCopyMessage(t('registrationSettings.copyFailed'));
    }
  };

  const handleRevoke = async (id: string) => {
    if (revokingId !== undefined) return;
    setRevokingId(id);
    setErrorText(undefined);
    try {
      await revokeInvite(id);
    } catch (error) {
      setErrorText(t(inviteFailureKeys[classifyInviteFailure(error)]));
    } finally {
      setRevokingId(undefined);
    }
    await reload();
  };

  return (
    <InvitesSettingsView
      t={t}
      registrationMode={registrationMode}
      invites={invites}
      loadFailed={loadFailed}
      isIssuing={isIssuing}
      issuedUrl={issuedUrl}
      copyMessage={copyMessage}
      errorText={errorText}
      revokingId={revokingId}
      onIssue={handleIssue}
      onCopy={handleCopy}
      onRevoke={handleRevoke}
    />
  );
};

export const RegistrationSettingsSection = () => {
  const [registrationMode, setRegistrationMode] = useState<RegistrationMode | undefined>(undefined);
  return (
    <>
      <RegistrationModeSettingsSection onModeSettled={setRegistrationMode} />
      <InvitesSettingsSection registrationMode={registrationMode} />
      <CreateAccountSettingsSection />
    </>
  );
};
