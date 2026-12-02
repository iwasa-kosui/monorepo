import { useEffect, useState } from 'hono/jsx';

import type { Translator } from '../../../i18n/translator.ts';
import {
  fetchInstanceSettingsOrThrow,
  type InstanceSettingsBody,
  readTranslator,
  saveInstanceSettings,
  supportedTimeZones,
} from '../../api/instanceSettings.ts';
import { SettingsSection } from './SettingsSection.tsx';

type Props = Readonly<{
  t: Translator;
  settings: InstanceSettingsBody;
  isLoaded: boolean;
  loadFailed: boolean;
  isSaving: boolean;
  savedMessage: string | undefined;
  errorText: string | undefined;
  timeZones: readonly string[];
  onChange: (settings: InstanceSettingsBody) => void;
  onSave: () => void;
}>;

const emptySettings: InstanceSettingsBody = {
  siteName: '',
  siteDescription: '',
  aboutText: '',
  timeZone: 'UTC',
  locale: 'ja',
  botPersona: '',
};

const inputClass =
  'w-full px-4 py-2 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset';
const labelClass = 'block text-sm font-medium text-charcoal dark:text-gray-200 mb-1';

export const InstanceSettingsView = (
  { t, settings, isLoaded, loadFailed, isSaving, savedMessage, errorText, timeZones, onChange, onSave }: Props,
) => (
  <SettingsSection id='instance' title={t('instanceSettings.title')}>
    <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-4'>
      <p class='text-sm text-charcoal-light dark:text-gray-400'>
        {t('instanceSettings.description')}
      </p>
      {loadFailed && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
          {t('common.settingsLoadFailed')}
        </p>
      )}
      <div>
        <label for='settings-instance-site-name' class={labelClass}>{t('instanceSettings.siteName')}</label>
        <input
          id='settings-instance-site-name'
          type='text'
          value={settings.siteName}
          maxLength={100}
          disabled={!isLoaded}
          onInput={(e: Event) => onChange({ ...settings, siteName: (e.target as HTMLInputElement).value })}
          class={inputClass}
        />
      </div>
      <div>
        <label for='settings-instance-site-description' class={labelClass}>
          {t('instanceSettings.siteDescription')}
        </label>
        <input
          id='settings-instance-site-description'
          type='text'
          value={settings.siteDescription}
          maxLength={500}
          disabled={!isLoaded}
          onInput={(e: Event) => onChange({ ...settings, siteDescription: (e.target as HTMLInputElement).value })}
          class={inputClass}
        />
      </div>
      <div>
        <label for='settings-instance-about-text' class={labelClass}>{t('instanceSettings.aboutText')}</label>
        <textarea
          id='settings-instance-about-text'
          value={settings.aboutText}
          rows={8}
          maxLength={10000}
          disabled={!isLoaded}
          onInput={(e: Event) => onChange({ ...settings, aboutText: (e.target as HTMLTextAreaElement).value })}
          class={`${inputClass} resize-y`}
        />
        <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1'>{t('instanceSettings.aboutTextHint')}</p>
      </div>
      <div>
        <label for='settings-instance-time-zone' class={labelClass}>{t('instanceSettings.timeZone')}</label>
        <input
          id='settings-instance-time-zone'
          type='text'
          value={settings.timeZone}
          list={timeZones.length > 0 ? 'settings-instance-time-zone-options' : undefined}
          placeholder='Asia/Tokyo'
          disabled={!isLoaded}
          onInput={(e: Event) => onChange({ ...settings, timeZone: (e.target as HTMLInputElement).value })}
          class={inputClass}
        />
        {timeZones.length > 0 && (
          <datalist id='settings-instance-time-zone-options'>
            {timeZones.map((timeZone) => <option key={timeZone} value={timeZone} />)}
          </datalist>
        )}
      </div>
      <div>
        <label for='settings-instance-locale' class={labelClass}>{t('instanceSettings.locale')}</label>
        <select
          id='settings-instance-locale'
          value={settings.locale}
          disabled={!isLoaded}
          onChange={() => onChange({ ...settings, locale: 'ja' })}
          class={inputClass}
        >
          <option value='ja'>{t('instanceSettings.localeJa')}</option>
        </select>
      </div>
      <div>
        <label for='settings-instance-bot-persona' class={labelClass}>bot の人格文</label>
        <textarea
          id='settings-instance-bot-persona'
          value={settings.botPersona}
          rows={8}
          maxLength={10000}
          disabled={!isLoaded}
          onInput={(e: Event) => onChange({ ...settings, botPersona: (e.target as HTMLTextAreaElement).value })}
          class={`${inputClass} resize-y`}
        />
        <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1'>
          AI エージェントの bot の物の見方や文体を、bot
          への指示として書きます。空のときは、既定の文面（です・ます体で、事実に基づいて簡潔に答える）を使います。
        </p>
      </div>
      {errorText !== undefined && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
      )}
      {savedMessage !== undefined && <p role='status' class='text-sage-dark dark:text-sage text-sm'>{savedMessage}</p>}
      <div class='flex justify-end'>
        <button
          type='button'
          disabled={!isLoaded || isSaving}
          onClick={onSave}
          class='px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]'
        >
          {isSaving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </div>
  </SettingsSection>
);

export const InstanceSettingsSection = () => {
  const t = readTranslator(document);
  const [settings, setSettings] = useState<InstanceSettingsBody>(emptySettings);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchInstanceSettingsOrThrow().then(
      (loaded) => {
        setSettings(loaded);
        setIsLoaded(true);
      },
      () => setLoadFailed(true),
    );
  }, []);

  const handleChange = (next: InstanceSettingsBody) => {
    setSettings(next);
    setSavedMessage(undefined);
    setErrorText(undefined);
  };

  const handleSave = async () => {
    if (isSaving || !isLoaded) return;
    setIsSaving(true);
    setSavedMessage(undefined);
    setErrorText(undefined);
    const outcome = await saveInstanceSettings(settings, t);
    setIsSaving(false);
    if (outcome.ok) {
      setSettings(outcome.settings);
      setSavedMessage(t('common.saved'));
    } else {
      setErrorText(outcome.message);
    }
  };

  return (
    <InstanceSettingsView
      t={t}
      settings={settings}
      isLoaded={isLoaded}
      loadFailed={loadFailed}
      isSaving={isSaving}
      savedMessage={savedMessage}
      errorText={errorText}
      timeZones={supportedTimeZones()}
      onChange={handleChange}
      onSave={handleSave}
    />
  );
};
