import { useEffect, useState } from 'hono/jsx';

import {
  type ActorPluginBody,
  deleteActorPluginSecret,
  fetchActorPlugins,
  fetchActorPluginSecrets,
  fetchActorPluginSettings,
  isUnauthorizedError,
  saveActorPluginSecret,
  saveActorPluginSettings,
  setActorPluginEnabled,
} from '../../api/mastodonClient.ts';
import { describePluginCapabilities } from './pluginCapabilities.ts';
import { PluginActorSecretsEditor } from './PluginCredentials.tsx';
import { PluginSettingsEditor } from './PluginSettingsForm.tsx';
import { SettingsSection } from './SettingsSection.tsx';

type Props = Readonly<{
  plugins: readonly ActorPluginBody[] | undefined;
  loadFailed: boolean;
  togglingIds: readonly string[];
  openSettingsIds: readonly string[];
  errorText: string | undefined;
  onToggle: (plugin: ActorPluginBody) => void;
  onToggleSettings: (plugin: ActorPluginBody) => void;
  onSettingsSaved: () => void;
}>;

export const PluginsSettingsView = (
  { plugins, loadFailed, togglingIds, openSettingsIds, errorText, onToggle, onToggleSettings, onSettingsSaved }: Props,
) => {
  if (plugins === undefined && !loadFailed) return null;
  if (plugins !== undefined && plugins.length === 0) return null;
  return (
    <SettingsSection id='plugins' title='プラグイン'>
      <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
        <p class='text-sm text-charcoal-light dark:text-gray-400'>自分のアカウントで使うプラグインを選びます。</p>
        {loadFailed && (
          <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
            プラグインを読み込めませんでした
          </p>
        )}
        {errorText !== undefined && (
          <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
        )}
        <ul class='space-y-2'>
          {(plugins ?? []).map((plugin) => (
            <li key={plugin.id} class='space-y-0.5'>
              <label class='flex items-center gap-2 text-sm text-charcoal dark:text-white cursor-pointer'>
                <input
                  type='checkbox'
                  checked={plugin.enabled}
                  disabled={togglingIds.includes(plugin.id)}
                  onChange={() => onToggle(plugin)}
                />
                {plugin.id}
              </label>
              {describePluginCapabilities(plugin.capabilities) !== undefined && (
                <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                  {describePluginCapabilities(plugin.capabilities)}
                </span>
              )}
              {plugin.hasActorSettings && !plugin.actorSettingsValid && (
                <span class='block text-xs text-terracotta dark:text-terracotta-light'>
                  設定が検証に通らないため、このアカウントではプラグインが止まっています
                </span>
              )}
              {(plugin.hasActorSettings || plugin.hasActorSecrets) && (
                <button
                  type='button'
                  aria-expanded={openSettingsIds.includes(plugin.id)}
                  onClick={() => onToggleSettings(plugin)}
                  class='text-xs text-terracotta hover:text-terracotta-dark dark:text-terracotta-light underline'
                >
                  設定
                </button>
              )}
              {plugin.hasActorSettings && openSettingsIds.includes(plugin.id) && (
                <div class='pt-2'>
                  <PluginSettingsEditor
                    idPrefix={`plugin-actor-${plugin.id}`}
                    load={() => fetchActorPluginSettings(plugin.id)}
                    save={(values) => saveActorPluginSettings(plugin.id, values)}
                    onSaved={onSettingsSaved}
                  />
                </div>
              )}
              {plugin.hasActorSecrets && openSettingsIds.includes(plugin.id) && (
                <div class='pt-3'>
                  <PluginActorSecretsEditor
                    idPrefix={`plugin-actor-secret-${plugin.id}`}
                    load={() => fetchActorPluginSecrets(plugin.id)}
                    save={(name, value) => saveActorPluginSecret(plugin.id, name, value)}
                    remove={(name) => deleteActorPluginSecret(plugin.id, name)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </SettingsSection>
  );
};

export const PluginsSettingsSection = () => {
  const [plugins, setPlugins] = useState<readonly ActorPluginBody[] | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [togglingIds, setTogglingIds] = useState<readonly string[]>([]);
  const [openSettingsIds, setOpenSettingsIds] = useState<readonly string[]>([]);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchActorPlugins().then(setPlugins, (error) => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setLoadFailed(true);
    });
  }, []);

  const handleToggleSettings = (plugin: ActorPluginBody) =>
    setOpenSettingsIds((ids) => ids.includes(plugin.id) ? ids.filter((id) => id !== plugin.id) : [...ids, plugin.id]);

  const handleSettingsSaved = () => {
    fetchActorPlugins().then(setPlugins, (error) => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setErrorText(error instanceof Error ? error.message : String(error));
    });
  };

  const handleToggle = async (plugin: ActorPluginBody) => {
    if (togglingIds.includes(plugin.id)) return;
    setTogglingIds((ids) => [...ids, plugin.id]);
    setErrorText(undefined);
    try {
      const saved = await setActorPluginEnabled(plugin.id, !plugin.enabled);
      setPlugins((current) =>
        current?.map((item) => item.id === saved.id ? { ...item, enabled: saved.enabled } : item)
      );
    } catch (error) {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setErrorText(error instanceof Error ? error.message : String(error));
    } finally {
      setTogglingIds((ids) => ids.filter((id) => id !== plugin.id));
    }
  };

  return (
    <PluginsSettingsView
      plugins={plugins}
      loadFailed={loadFailed}
      togglingIds={togglingIds}
      openSettingsIds={openSettingsIds}
      errorText={errorText}
      onToggle={handleToggle}
      onToggleSettings={handleToggleSettings}
      onSettingsSaved={handleSettingsSaved}
    />
  );
};
