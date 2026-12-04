import { useEffect, useState } from 'hono/jsx';

import {
  fetchInstancePluginEventHandlers,
  fetchInstancePlugins,
  fetchInstancePluginSecrets,
  fetchInstancePluginSettings,
  type InstancePluginBody,
  isUnauthorizedError,
  type RejectedPluginBody,
  resumeInstancePlugin,
  saveInstancePluginSettings,
  setInstancePluginEnabled,
} from '../../api/mastodonClient.ts';
import { describePluginCapabilities } from './pluginCapabilities.ts';
import { PluginInstanceSecretsPanel } from './PluginCredentials.tsx';
import { PluginEventHandlersPanel, type PluginEventHandlersState } from './PluginEventHandlersPanel.tsx';
import { pluginEventOperationTexts } from './pluginEventOperations.ts';
import { PluginSettingsEditor } from './PluginSettingsForm.tsx';
import { SettingsSection } from './SettingsSection.tsx';

type Props = Readonly<{
  plugins: readonly InstancePluginBody[] | undefined;
  rejected: readonly RejectedPluginBody[];
  loadFailed: boolean;
  togglingIds: readonly string[];
  resumingIds: readonly string[];
  openSettingsIds: readonly string[];
  errorText: string | undefined;
  eventHandlers?: Readonly<Record<string, PluginEventHandlersState>>;
  onToggle: (plugin: InstancePluginBody) => void;
  onResume: (plugin: InstancePluginBody) => void;
  onToggleSettings: (plugin: InstancePluginBody) => void;
  onSettingsSaved: () => void;
}>;

const formatSuspendedUntil = (suspendedUntil: string): string =>
  new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(suspendedUntil));

export const PluginInstallationsSettingsView = (
  {
    plugins,
    rejected,
    loadFailed,
    togglingIds,
    resumingIds,
    openSettingsIds,
    errorText,
    eventHandlers = {},
    onToggle,
    onResume,
    onToggleSettings,
    onSettingsSaved,
  }: Props,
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
              {describePluginCapabilities(plugin.capabilities) !== undefined && (
                <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                  {describePluginCapabilities(plugin.capabilities)}
                </span>
              )}
              {plugin.suspendedUntil !== null && (
                <div class='flex items-center gap-2'>
                  <span class='block text-xs text-terracotta dark:text-terracotta-light'>
                    連続して失敗したため停止中です（{formatSuspendedUntil(plugin.suspendedUntil)} まで）
                  </span>
                  <button
                    type='button'
                    disabled={resumingIds.includes(plugin.id)}
                    onClick={() => onResume(plugin)}
                    class='text-xs text-terracotta hover:text-terracotta-dark dark:text-terracotta-light underline'
                  >
                    停止を解除
                  </button>
                </div>
              )}
              <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                {`${pluginEventOperationTexts.pluginConsecutiveFailures}: ${plugin.consecutiveFailures}`}
              </span>
              {plugin.hasInstanceSettings && !plugin.instanceSettingsValid && (
                <span class='block text-xs text-terracotta dark:text-terracotta-light'>
                  設定が検証に通らないため、このプラグインは止まっています
                </span>
              )}
              {(plugin.hasInstanceSettings || plugin.hasInstanceSecrets) && (
                <button
                  type='button'
                  aria-expanded={openSettingsIds.includes(plugin.id)}
                  onClick={() => onToggleSettings(plugin)}
                  class='text-xs text-terracotta hover:text-terracotta-dark dark:text-terracotta-light underline'
                >
                  設定
                </button>
              )}
              {plugin.hasInstanceSettings && openSettingsIds.includes(plugin.id) && (
                <div class='pt-2'>
                  <PluginSettingsEditor
                    idPrefix={`plugin-installation-${plugin.id}`}
                    load={() => fetchInstancePluginSettings(plugin.id)}
                    save={(values) => saveInstancePluginSettings(plugin.id, values)}
                    onSaved={onSettingsSaved}
                  />
                </div>
              )}
              {plugin.hasInstanceSecrets && openSettingsIds.includes(plugin.id) && (
                <div class='pt-3'>
                  <PluginInstanceSecretsPanel load={() => fetchInstancePluginSecrets(plugin.id)} />
                </div>
              )}
              {plugin.hasEventHandlers && eventHandlers[plugin.id] !== undefined && (
                <div class='pt-2'>
                  <PluginEventHandlersPanel state={eventHandlers[plugin.id]!} />
                </div>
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
  const [resumingIds, setResumingIds] = useState<readonly string[]>([]);
  const [openSettingsIds, setOpenSettingsIds] = useState<readonly string[]>([]);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);
  const [eventHandlers, setEventHandlers] = useState<Readonly<Record<string, PluginEventHandlersState>>>({});

  const loadEventHandlers = (pluginId: string) =>
    fetchInstancePluginEventHandlers(pluginId).then((body): PluginEventHandlersState => ({ status: 'loaded', body }), (
      error,
    ): PluginEventHandlersState => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
      }
      return { status: 'failed' };
    }).then((state) => setEventHandlers((current) => ({ ...current, [pluginId]: state })));

  useEffect(() => {
    fetchInstancePlugins().then((loaded) => {
      setPlugins(loaded.plugins);
      setRejected(loaded.rejected);
      for (const plugin of loaded.plugins) if (plugin.hasEventHandlers) void loadEventHandlers(plugin.id);
    }, (error) => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setLoadFailed(true);
    });
  }, []);

  const handleToggleSettings = (plugin: InstancePluginBody) =>
    setOpenSettingsIds((ids) => ids.includes(plugin.id) ? ids.filter((id) => id !== plugin.id) : [...ids, plugin.id]);

  const reloadPlugins = () =>
    fetchInstancePlugins().then((loaded) => {
      setPlugins(loaded.plugins);
      setRejected(loaded.rejected);
    }, (error) => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setErrorText(error instanceof Error ? error.message : String(error));
    });

  const handleToggle = async (plugin: InstancePluginBody) => {
    if (togglingIds.includes(plugin.id)) return;
    setTogglingIds((ids) => [...ids, plugin.id]);
    setErrorText(undefined);
    try {
      const saved = await setInstancePluginEnabled(plugin.id, !plugin.enabled);
      setPlugins((current) =>
        current?.map((item) => item.id === saved.id ? { ...item, enabled: saved.enabled } : item)
      );
      if (plugin.hasEventHandlers) void loadEventHandlers(plugin.id);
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

  const handleResume = async (plugin: InstancePluginBody) => {
    if (resumingIds.includes(plugin.id)) return;
    setResumingIds((ids) => [...ids, plugin.id]);
    setErrorText(undefined);
    try {
      await resumeInstancePlugin(plugin.id);
      await reloadPlugins();
    } catch (error) {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setErrorText('停止を解除できませんでした');
      await reloadPlugins();
    } finally {
      setResumingIds((ids) => ids.filter((id) => id !== plugin.id));
    }
  };

  return (
    <PluginInstallationsSettingsView
      plugins={plugins}
      rejected={rejected}
      loadFailed={loadFailed}
      togglingIds={togglingIds}
      resumingIds={resumingIds}
      openSettingsIds={openSettingsIds}
      errorText={errorText}
      eventHandlers={eventHandlers}
      onToggle={handleToggle}
      onResume={handleResume}
      onToggleSettings={handleToggleSettings}
      onSettingsSaved={reloadPlugins}
    />
  );
};
