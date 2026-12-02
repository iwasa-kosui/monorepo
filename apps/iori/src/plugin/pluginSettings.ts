import {
  checkPluginSettingsSchema,
  type IoriPlugin,
  type PluginSettingsJsonSchema,
} from '@iwasa-kosui/iori-plugin-api';

import type { PluginSettingsIssue, PluginSettingsValues } from '../domain/pluginActorSetting/pluginActorSetting.ts';

export type PluginSettingsKind = 'instance' | 'actor';

export type PluginSettingsParsed =
  | Readonly<{ ok: true; values: PluginSettingsValues }>
  | Readonly<{ ok: false; issues: readonly PluginSettingsIssue[] }>;

export type PluginSettingsView = Readonly<{
  schema: PluginSettingsJsonSchema;
  values: PluginSettingsValues;
  issues: readonly PluginSettingsIssue[];
}>;

const schemaOf = (plugin: IoriPlugin, kind: PluginSettingsKind) => plugin.settings?.[kind];

const isDeclared = (plugin: IoriPlugin, kind: PluginSettingsKind): boolean => schemaOf(plugin, kind) !== undefined;

const parse = (plugin: IoriPlugin, kind: PluginSettingsKind, raw: unknown): PluginSettingsParsed => {
  const schema = schemaOf(plugin, kind);
  if (schema === undefined) return { ok: true, values: {} };
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, values: parsed.data };
  return {
    ok: false,
    issues: parsed.error.issues.map((issue) => ({
      path: issue.path.map((key) => typeof key === 'symbol' ? String(key) : key),
      message: issue.message,
    })),
  };
};

const jsonSchemaOf = (plugin: IoriPlugin, kind: PluginSettingsKind): PluginSettingsJsonSchema | undefined => {
  const checked = checkPluginSettingsSchema(schemaOf(plugin, kind));
  return checked.ok ? checked.jsonSchema : undefined;
};

const viewOf = (
  plugin: IoriPlugin,
  kind: PluginSettingsKind,
  stored: PluginSettingsValues,
): PluginSettingsView | undefined => {
  const schema = jsonSchemaOf(plugin, kind);
  if (schema === undefined) return undefined;
  const parsed = parse(plugin, kind, stored);
  return { schema, values: stored, issues: parsed.ok ? [] : parsed.issues };
};

export const PluginSettings = { isDeclared, parse, viewOf } as const;
