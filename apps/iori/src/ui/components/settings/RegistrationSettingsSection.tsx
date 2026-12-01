import { useEffect, useState } from 'hono/jsx';

import {
  createAccountByAdmin,
  fetchRegistrationMode,
  type RegistrationMode,
  saveRegistrationMode,
} from '../../api/mastodonClient.ts';
import { type AccountCreationFailure, classifyAccountCreationFailure } from './accountCreationFailure.ts';
import { SettingsSection } from './SettingsSection.tsx';

const registrationModes: readonly Readonly<{ value: RegistrationMode; label: string; description: string }>[] = [
  {
    value: 'invite',
    label: '招待制（既定）',
    description: '管理者が発行した招待リンクを持つ人だけが登録できます。招待リンクの発行は今後追加します。',
  },
  {
    value: 'admin_created',
    label: '管理者がアカウントを作る',
    description: '登録画面からは登録できません。管理者が下のフォームでアカウントを作ります。',
  },
  {
    value: 'open',
    label: '誰でも登録できる',
    description: '登録画面から誰でもアカウントを作れます。',
  },
];

const accountCreationFailureMessages: Readonly<Record<AccountCreationFailure, string>> = {
  usernameTaken: 'そのユーザー名は使われています',
  invalidInput: 'ユーザー名またはパスワードの形式が正しくありません（パスワードは16文字以上）',
  failed: '作成できませんでした',
};

const inputClass =
  'w-full px-4 py-2 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset';
const buttonClass =
  'px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]';

const valueOf = (event: Event): string => (event.target as HTMLInputElement).value;

type ModeProps = Readonly<{
  mode: RegistrationMode;
  loadFailed: boolean;
  isSaving: boolean;
  savedMessage: string | undefined;
  errorText: string | undefined;
  onChange: (mode: RegistrationMode) => void;
  onSave: () => void;
}>;

export const RegistrationModeSettingsView = (
  { mode, loadFailed, isSaving, savedMessage, errorText, onChange, onSave }: ModeProps,
) => (
  <SettingsSection id='registration' title='登録'>
    <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
      {loadFailed && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
          設定を読み込めませんでした
        </p>
      )}
      <div role='radiogroup' aria-label='登録方式' class='space-y-3'>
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
              <span class='block text-sm text-charcoal dark:text-white'>{option.label}</span>
              <span class='block text-xs text-charcoal-light dark:text-gray-400'>{option.description}</span>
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
          {isSaving ? '保存中...' : '保存'}
        </button>
      </div>
    </div>
  </SettingsSection>
);

export const RegistrationModeSettingsSection = () => {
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
      setSavedMessage('保存しました');
    } catch {
      setErrorText('保存できませんでした');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RegistrationModeSettingsView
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
  { username, password, isCreating, createdMessage, errorText, onUsernameInput, onPasswordInput, onSubmit }:
    CreateAccountProps,
) => (
  <SettingsSection id='create-account' title='アカウントの作成'>
    <form
      onSubmit={onSubmit}
      class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'
    >
      <label class='block space-y-1'>
        <span class='text-sm text-charcoal-light dark:text-gray-400'>ユーザー名</span>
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
        <span class='text-sm text-charcoal-light dark:text-gray-400'>パスワード</span>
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
          {isCreating ? '作成中...' : '作成'}
        </button>
      </div>
    </form>
  </SettingsSection>
);

export const CreateAccountSettingsSection = () => {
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
      setCreatedMessage(`@${created.username} を作成しました`);
      setUsername('');
      setPassword('');
    } catch (error) {
      setErrorText(accountCreationFailureMessages[classifyAccountCreationFailure(error)]);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <CreateAccountSettingsView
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
