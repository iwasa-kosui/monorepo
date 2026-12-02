import { useEffect, useState } from 'hono/jsx';

import {
  isUnauthorizedError,
  type PluginSettingsBody,
  type PluginSettingsIssueBody,
  type SavePluginSettingsOutcome,
} from '../../api/mastodonClient.ts';

type Values = Readonly<Record<string, unknown>>;

type FieldBase = Readonly<{
  name: string;
  label: string;
  description: string | undefined;
  required: boolean;
  defaultValue: unknown;
}>;

export type SettingsField =
  & FieldBase
  & (
    | Readonly<{
      kind: 'string';
      format: string | undefined;
      options: readonly string[] | undefined;
      minLength: number | undefined;
      maxLength: number | undefined;
      pattern: string | undefined;
    }>
    | Readonly<{
      kind: 'number';
      integer: boolean;
      minimum: number | undefined;
      maximum: number | undefined;
    }>
    | Readonly<{ kind: 'boolean' }>
    | Readonly<{ kind: 'array' }>
  );

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const textOrUndefined = (value: unknown): string | undefined => typeof value === 'string' ? value : undefined;

const numberOrUndefined = (value: unknown): number | undefined => typeof value === 'number' ? value : undefined;

const readField = (
  name: string,
  property: Readonly<Record<string, unknown>>,
  required: boolean,
): SettingsField | undefined => {
  const base: FieldBase = {
    name,
    label: textOrUndefined(property.title) ?? name,
    description: textOrUndefined(property.description),
    required,
    defaultValue: property.default,
  };
  switch (property.type) {
    case 'string':
      return {
        ...base,
        kind: 'string',
        format: textOrUndefined(property.format),
        options: Array.isArray(property.enum)
          ? property.enum.filter((item): item is string => typeof item === 'string')
          : undefined,
        minLength: numberOrUndefined(property.minLength),
        maxLength: numberOrUndefined(property.maxLength),
        pattern: textOrUndefined(property.pattern),
      };
    case 'number':
    case 'integer':
      return {
        ...base,
        kind: 'number',
        integer: property.type === 'integer',
        minimum: numberOrUndefined(property.minimum),
        maximum: numberOrUndefined(property.maximum),
      };
    case 'boolean':
      return { ...base, kind: 'boolean' };
    case 'array':
      return { ...base, kind: 'array' };
    default:
      return undefined;
  }
};

export const readSettingsFields = (schema: Readonly<Record<string, unknown>>): readonly SettingsField[] => {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required : [];
  return Object.entries(properties).flatMap(([name, property]) => {
    const field = isRecord(property) ? readField(name, property, required.includes(name)) : undefined;
    return field === undefined ? [] : [field];
  });
};

export const textToLines = (text: string): readonly string[] => text === '' ? [] : text.split('\n');

export const linesToText = (lines: readonly string[]): string => lines.join('\n');

export const normalizeSettingsValues = (fields: readonly SettingsField[], values: Values): Values => {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([name, value]) => {
      const field = fields.find((item) => item.name === name);
      return field?.kind === 'array' && Array.isArray(value)
        ? [name, value.filter((line) => typeof line !== 'string' || line.trim() !== '')]
        : [name, value];
    }),
  );
  const booleans = fields.flatMap((field) =>
    field.kind === 'boolean' && normalized[field.name] === undefined
      ? [[field.name, field.defaultValue ?? false] as const]
      : []
  );
  return { ...normalized, ...Object.fromEntries(booleans) };
};

export const partitionIssues = (
  fields: readonly SettingsField[],
  issues: readonly PluginSettingsIssueBody[],
): Readonly<
  { byField: ReadonlyMap<string, readonly PluginSettingsIssueBody[]>; general: readonly PluginSettingsIssueBody[] }
> => {
  const names = new Set(fields.map((field) => field.name));
  const byField = new Map<string, readonly PluginSettingsIssueBody[]>();
  const general: PluginSettingsIssueBody[] = [];
  for (const issue of issues) {
    const head = issue.path[0];
    if (typeof head === 'string' && names.has(head)) byField.set(head, [...(byField.get(head) ?? []), issue]);
    else general.push(issue);
  }
  return { byField, general };
};

const inputClass =
  'w-full px-4 py-2 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset';
const labelClass = 'block text-sm font-medium text-charcoal dark:text-gray-200 mb-1';

type FormProps = Readonly<{
  idPrefix: string;
  schema: Readonly<Record<string, unknown>>;
  values: Values;
  issues: readonly PluginSettingsIssueBody[];
  isSaving: boolean;
  savedMessage: string | undefined;
  errorText: string | undefined;
  onChange: (values: Values) => void;
  onSave: () => void;
}>;

type FieldProps = Readonly<{
  id: string;
  field: SettingsField;
  value: unknown;
  issues: readonly PluginSettingsIssueBody[];
  onValue: (value: unknown) => void;
}>;

const withoutKey = (values: Values, name: string): Values =>
  Object.fromEntries(Object.entries(values).filter(([key]) => key !== name));

const withValue = (values: Values, name: string, value: unknown): Values =>
  value === undefined ? withoutKey(values, name) : { ...values, [name]: value };

const SettingsFieldInput = ({ id, field, value, onValue }: Omit<FieldProps, 'issues'>) => {
  switch (field.kind) {
    case 'string': {
      const text = typeof value === 'string' ? value : '';
      if (field.options !== undefined) {
        return (
          <select
            id={id}
            value={text}
            onChange={(e: Event) => {
              const next = (e.target as HTMLSelectElement).value;
              onValue(next === '' ? undefined : next);
            }}
            class={inputClass}
          >
            {!field.required && <option value=''></option>}
            {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        );
      }
      return (
        <input
          id={id}
          type={field.format === 'uri' ? 'url' : 'text'}
          value={text}
          maxLength={field.maxLength}
          onInput={(e: Event) => {
            const next = (e.target as HTMLInputElement).value;
            onValue(next === '' ? undefined : next);
          }}
          class={inputClass}
        />
      );
    }
    case 'number':
      return (
        <input
          id={id}
          type='number'
          value={typeof value === 'number' ? String(value) : ''}
          step={field.integer ? 1 : 'any'}
          onInput={(e: Event) => {
            const next = (e.target as HTMLInputElement).value;
            onValue(next === '' ? undefined : Number(next));
          }}
          class={inputClass}
        />
      );
    case 'boolean':
      return (
        <input
          id={id}
          type='checkbox'
          checked={value === true}
          onChange={(e: Event) => onValue((e.target as HTMLInputElement).checked)}
        />
      );
    case 'array':
      return (
        <textarea
          id={id}
          value={Array.isArray(value) ? linesToText(value.map(String)) : ''}
          rows={4}
          onInput={(e: Event) => onValue(textToLines((e.target as HTMLTextAreaElement).value))}
          class={`${inputClass} resize-y`}
        />
      );
  }
};

const SettingsFieldView = ({ id, field, value, issues, onValue }: FieldProps) => (
  <div>
    <label
      for={id}
      class={field.kind === 'boolean'
        ? 'flex items-center gap-2 text-sm text-charcoal dark:text-white cursor-pointer'
        : labelClass}
    >
      {field.kind === 'boolean' && <SettingsFieldInput id={id} field={field} value={value} onValue={onValue} />}
      {field.label}
      {field.required && <span class='text-terracotta dark:text-terracotta-light' aria-hidden='true'>{' *'}</span>}
    </label>
    {field.kind !== 'boolean' && <SettingsFieldInput id={id} field={field} value={value} onValue={onValue} />}
    {field.description !== undefined && (
      <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1'>{field.description}</p>
    )}
    {field.kind === 'array' && <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1'>1行に1つ入力します</p>}
    {issues.map((issue) => (
      <p key={issue.message} role='alert' class='text-xs text-terracotta dark:text-terracotta-light mt-1'>
        {issue.message}
      </p>
    ))}
  </div>
);

export const PluginSettingsFormView = (
  { idPrefix, schema, values, issues, isSaving, savedMessage, errorText, onChange, onSave }: FormProps,
) => {
  const fields = readSettingsFields(schema);
  const { byField, general } = partitionIssues(fields, issues);
  return (
    <div class='space-y-4'>
      {general.map((issue) => (
        <p key={issue.message} role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
          {issue.message}
        </p>
      ))}
      {fields.map((field) => (
        <SettingsFieldView
          key={field.name}
          id={`${idPrefix}-${field.name}`}
          field={field}
          value={values[field.name] ?? field.defaultValue}
          issues={byField.get(field.name) ?? []}
          onValue={(value) => onChange(withValue(values, field.name, value))}
        />
      ))}
      {errorText !== undefined && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
      )}
      {savedMessage !== undefined && <p role='status' class='text-sage-dark dark:text-sage text-sm'>{savedMessage}</p>}
      <div class='flex justify-end'>
        <button
          type='button'
          disabled={isSaving}
          onClick={onSave}
          class='px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]'
        >
          {isSaving ? '保存中' : '保存'}
        </button>
      </div>
    </div>
  );
};

type EditorProps = Readonly<{
  idPrefix: string;
  load: () => Promise<PluginSettingsBody>;
  save: (values: Values) => Promise<SavePluginSettingsOutcome>;
  onSaved: () => void;
}>;

export const PluginSettingsEditor = ({ idPrefix, load, save, onSaved }: EditorProps) => {
  const [settings, setSettings] = useState<PluginSettingsBody | undefined>(undefined);
  const [draft, setDraft] = useState<Values>({});
  const [issues, setIssues] = useState<readonly PluginSettingsIssueBody[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  useEffect(() => {
    load().then((loaded) => {
      setSettings(loaded);
      setDraft(loaded.values);
      setIssues(loaded.issues);
    }, (error) => {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setLoadFailed(true);
    });
  }, []);

  const handleChange = (next: Values) => {
    setDraft(next);
    setSavedMessage(undefined);
    setErrorText(undefined);
  };

  const handleSave = async () => {
    if (isSaving || settings === undefined) return;
    setIsSaving(true);
    setSavedMessage(undefined);
    setErrorText(undefined);
    try {
      const outcome = await save(normalizeSettingsValues(readSettingsFields(settings.schema), draft));
      if (outcome.ok) {
        setSettings(outcome.settings);
        setDraft(outcome.settings.values);
        setIssues(outcome.settings.issues);
        setSavedMessage('保存しました');
        onSaved();
      } else {
        setIssues(outcome.issues);
      }
    } catch (error) {
      if (isUnauthorizedError(error)) {
        window.location.href = '/sign-in';
        return;
      }
      setErrorText(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSaving(false);
    }
  };

  if (loadFailed) {
    return <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>設定を読み込めませんでした</p>;
  }
  if (settings === undefined) return null;
  return (
    <PluginSettingsFormView
      idPrefix={idPrefix}
      schema={settings.schema}
      values={draft}
      issues={issues}
      isSaving={isSaving}
      savedMessage={savedMessage}
      errorText={errorText}
      onChange={handleChange}
      onSave={handleSave}
    />
  );
};
