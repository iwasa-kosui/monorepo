import { PluginSettingsValues } from '../../domain/pluginActorSetting/pluginActorSetting.ts';

export const toPluginSettingsValues = (column: string): PluginSettingsValues =>
  PluginSettingsValues.parseOrThrow(JSON.parse(column));
