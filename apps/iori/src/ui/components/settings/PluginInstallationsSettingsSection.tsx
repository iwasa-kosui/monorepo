import { useEffect, useState } from 'hono/jsx';

import {
  fetchInstancePlugins,
  type InstancePluginBody,
  isUnauthorizedError,
  type RejectedPluginBody,
  setInstancePluginEnabled,
} from '../../api/mastodonClient.ts';
import { SettingsSection } from './SettingsSection.tsx';

type Props = Readonly<{
  plugins: readonly InstancePluginBody[] | undefined;
  rejected: readonly RejectedPluginBody[];
  loadFailed: boolean;
  togglingIds: readonly string[];
  errorText: string | undefined;
  onToggle: (plugin: InstancePluginBody) => void;
}>;

const formatSuspendedUntil = (suspendedUntil: string): string =>
  new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(suspendedUntil));

export const PluginInstallationsSettingsView = (
  { plugins, rejected, loadFailed, togglingIds, errorText, onToggle }: Props,
) => {
  if (plugins === undefined && !loadFailed) return null;
  if (plugins !== undefined && plugins.length === 0 && rejected.length === 0) return null;
  return (
    <SettingsSection id='plugin-installations' title='プラグインの管理'>
      <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
        <p class='text-sm text-charcoal-light dark:text-gray-400'>
          このインスタンスで使うプラグインを選びます。無効にしたプラグインは、ルートが 404
          を返し、各ユーザーの一覧にも出ません。
        </p>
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
              {plugin.suspendedUntil !== null && (
                <span class='block text-xs text-terracotta dark:text-terracotta-light'>
                  連続して失敗したため停止中です（{formatSuspendedUntil(plugin.suspendedUntil)} まで）
                </span>
              )}
            </li>
          ))}
        </ul>
        {rejected.length > 0 && (
          <div class='space-y-2'>
            <p class='text-sm text-charcoal dark:text-white'>除外されたプラグイン</p>
            <ul class='space-y-2'>
              {rejected.map((plugin) => (
                <li key={plugin.id} class='space-y-0.5'>
                  <span class='block text-sm text-charcoal dark:text-white'>{plugin.id}</span>
                  {plugin.reasons.map((reason) => (
                    <span key={reason} class='block text-xs text-charcoal-light dark:text-gray-400'>{reason}</span>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SettingsSection>
  );
};

export const PluginInstallationsSettingsSection = () => {
  const [plugins, setPlugins] = useState<readonly InstancePluginBody[] | undefined>(undefined);
  const [rejected, setRejected] = useState<readonly RejectedPluginBody[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [togglingIds, setTogglingIds] = useState<readonly string[]>([]);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchInstancePlugins().then((loaded) => {
      setPlugins(loaded.plugins);
      setRejected(loaded.rejected);
    }, (error) => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setLoadFailed(true);
    });
  }, []);

  const handleToggle = async (plugin: InstancePluginBody) => {
    if (togglingIds.includes(plugin.id)) return;
    setTogglingIds((ids) => [...ids, plugin.id]);
    setErrorText(undefined);
    try {
      const saved = await setInstancePluginEnabled(plugin.id, !plugin.enabled);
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
    <PluginInstallationsSettingsView
      plugins={plugins}
      rejected={rejected}
      loadFailed={loadFailed}
      togglingIds={togglingIds}
      errorText={errorText}
      onToggle={handleToggle}
    />
  );
};
