import { useEffect, useState } from 'hono/jsx';

import type { PlainMessageKey, Translator } from '../../../i18n/translator.ts';
import { readTranslator } from '../../api/instanceSettings.ts';
import {
  createAccountByAdmin,
  fetchRegistrationMode,
  type RegistrationMode,
  saveRegistrationMode,
} from '../../api/mastodonClient.ts';
import { type AccountCreationFailure, classifyAccountCreationFailure } from './accountCreationFailure.ts';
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

export const RegistrationModeSettingsSection = () => {
  const t = readTranslator(document);
  const [mode, setMode] = useState<RegistrationMode>('invite');
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchRegistrationMode().then(setMode, () => setLoadFailed(true));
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
      setMode(await saveRegistrationMode(mode));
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

export const RegistrationSettingsSection = () => (
  <>
    <RegistrationModeSettingsSection />
    <CreateAccountSettingsSection />
  </>
);
