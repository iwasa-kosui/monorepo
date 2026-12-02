import { useEffect, useState } from 'hono/jsx';

import {
  type ActorPluginBody,
  fetchActorPlugins,
  isUnauthorizedError,
  setActorPluginEnabled,
} from '../../api/mastodonClient.ts';
import { SettingsSection } from './SettingsSection.tsx';

type Props = Readonly<{
  plugins: readonly ActorPluginBody[] | undefined;
  loadFailed: boolean;
  togglingIds: readonly string[];
  errorText: string | undefined;
  onToggle: (plugin: ActorPluginBody) => void;
}>;

export const PluginsSettingsView = ({ plugins, loadFailed, togglingIds, errorText, onToggle }: Props) => {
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
            <li key={plugin.id}>
              <label class='flex items-center gap-2 text-sm text-charcoal dark:text-white cursor-pointer'>
                <input
                  type='checkbox'
                  checked={plugin.enabled}
                  disabled={togglingIds.includes(plugin.id)}
                  onChange={() => onToggle(plugin)}
                />
                {plugin.id}
              </label>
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

  const handleToggle = async (plugin: ActorPluginBody) => {
    if (togglingIds.includes(plugin.id)) return;
    setTogglingIds((ids) => [...ids, plugin.id]);
    setErrorText(undefined);
    try {
      const saved = await setActorPluginEnabled(plugin.id, !plugin.enabled);
      setPlugins((current) => current?.map((item) => item.id === saved.id ? saved : item));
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
      errorText={errorText}
      onToggle={handleToggle}
    />
  );
};
