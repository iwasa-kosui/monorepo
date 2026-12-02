import { useEffect, useState } from 'hono/jsx';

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

const registrationModes: readonly Readonly<{ value: RegistrationMode; label: string; description: string }>[] = [
  {
    value: 'invite',
    label: '招待制（既定）',
    description: '管理者が発行した招待リンクを持つ人だけが登録できます。招待リンクは下の「招待リンク」で発行します。',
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

const inviteFailureMessages: Readonly<Record<InviteFailure, string>> = {
  used: '使用済みの招待リンクは取り消せません',
  notFound: '招待リンクが見つかりません',
  forbidden: '管理者だけが操作できます',
  failed: '操作できませんでした',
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

type ModeSectionProps = Readonly<{ onModeSettled: (mode: RegistrationMode) => void }>;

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

export const RegistrationModeSettingsSection = ({ onModeSettled }: ModeSectionProps) => {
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

type InvitesProps = Readonly<{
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
  <SettingsSection id='invites' title='招待リンク'>
    <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
      {shouldNoteInviteUnavailable(registrationMode) && (
        <p class='text-sm text-charcoal-light dark:text-gray-400'>
          招待リンクは、登録方式が招待制のときだけ使えます。
        </p>
      )}
      {loadFailed && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
          招待リンクの一覧を読み込めませんでした
        </p>
      )}
      <div class='flex justify-end'>
        <button type='button' disabled={isIssuing} onClick={onIssue} class={buttonClass}>
          {isIssuing ? '発行中...' : '招待リンクを発行'}
        </button>
      </div>
      {issuedUrl !== undefined && (
        <div class='space-y-2'>
          <div class='flex gap-2'>
            <input type='text' readOnly value={issuedUrl} aria-label='招待リンク' class={inputClass} />
            <button type='button' onClick={onCopy} class={`${buttonClass} shrink-0 whitespace-nowrap`}>コピー</button>
          </div>
          <p class='text-xs text-charcoal-light dark:text-gray-400'>
            このリンクは今だけ表示されます。7日間有効で、1回だけ使えます。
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
                  {inviteStatusLabel(invite.status, invite.usedByUsername)}
                </span>
                <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                  発行 {formatInviteDate(invite.createdAt)}
                </span>
                <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                  期限 {formatInviteDate(invite.expiresAt)}
                </span>
              </span>
              {canRevokeInvite(invite.status) && (
                <button
                  type='button'
                  disabled={revokingId === invite.id}
                  onClick={() => onRevoke(invite.id)}
                  class={buttonClass}
                >
                  取り消す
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
      setErrorText(inviteFailureMessages[classifyInviteFailure(error)]);
    } finally {
      setIsIssuing(false);
    }
  };

  const handleCopy = async () => {
    if (issuedUrl === undefined) return;
    try {
      await navigator.clipboard.writeText(issuedUrl);
      setCopyMessage('コピーしました');
    } catch {
      setCopyMessage('コピーできませんでした');
    }
  };

  const handleRevoke = async (id: string) => {
    if (revokingId !== undefined) return;
    setRevokingId(id);
    setErrorText(undefined);
    try {
      await revokeInvite(id);
    } catch (error) {
      setErrorText(inviteFailureMessages[classifyInviteFailure(error)]);
    } finally {
      setRevokingId(undefined);
    }
    await reload();
  };

  return (
    <InvitesSettingsView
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
