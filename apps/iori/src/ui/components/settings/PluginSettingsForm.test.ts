import { describe, expect, it, vi } from 'vitest';

import {
  normalizeSettingsValues,
  partitionIssues,
  PluginSettingsFormView,
  readSettingsFields,
  textToLines,
} from './PluginSettingsForm.tsx';

const schema = {
  type: 'object',
  properties: {
    endpoint: { type: 'string', format: 'uri', title: '送信先', description: '通知の送信先' },
    mode: { type: 'string', enum: ['fast', 'slow'], default: 'slow' },
    retries: { type: 'integer', minimum: 0, maximum: 5, default: 3 },
    ratio: { type: 'number' },
    notify: { type: 'boolean', default: true },
    tags: { type: 'array', items: { type: 'string' } },
  },
  required: ['endpoint'],
};

const baseProps: Parameters<typeof PluginSettingsFormView>[0] = {
  idPrefix: 'p',
  schema,
  values: {},
  issues: [],
  isSaving: false,
  savedMessage: undefined,
  errorText: undefined,
  onChange: () => {},
  onSave: () => {},
};

const collect = (node: unknown, tagName: string): readonly Record<string, unknown>[] => {
  if (Array.isArray(node)) return node.flatMap((child) => collect(child, tagName));
  if (typeof node !== 'object' || node === null || !('tag' in node)) return [];
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  if (tag === tagName) return [props];
  if (typeof tag === 'function') return collect(tag({ ...props, children }), tagName);
  return collect(children, tagName);
};

const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node !== 'object' || node === null || !('tag' in node)) return '';
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  return typeof tag === 'function' ? textOf(tag({ ...props, children })) : textOf(children);
};

const inputById = (view: unknown, id: string) => collect(view, 'input').find((props) => props.id === id)!;
const typed = (value: string) => ({ target: { value } }) as unknown as Event;

describe('readSettingsFields', () => {
  it('title がなければプロパティ名をラベルにし、required の項目に印を付ける', () => {
    const fields = readSettingsFields(schema);

    expect(fields.find((field) => field.name === 'endpoint')).toMatchObject({ label: '送信先', required: true });
    expect(fields.find((field) => field.name === 'mode')).toMatchObject({ label: 'mode', required: false });
  });

  it('対応しない型のプロパティは読み飛ばす', () => {
    const fields = readSettingsFields({ properties: { nested: { type: 'object' }, name: { type: 'string' } } });

    expect(fields.map((field) => field.name)).toEqual(['name']);
  });
});

describe('textToLines と normalizeSettingsValues', () => {
  it('空の入力は 0 行とし、改行で行に分ける', () => {
    expect(textToLines('')).toEqual([]);
    expect(textToLines('a\nb')).toEqual(['a', 'b']);
  });

  it('保存するときは配列の空行を除き、ほかの値はそのまま残す', () => {
    const values = normalizeSettingsValues(readSettingsFields(schema), { tags: ['a', '', '  ', 'b'], retries: 2 });

    expect(values).toEqual({ tags: ['a', 'b'], retries: 2, notify: true });
  });

  it('真偽値の項目が未設定なら、default があれば default を、なければ false を入れる', () => {
    const fields = readSettingsFields({
      properties: { withDefault: { type: 'boolean', default: true }, plain: { type: 'boolean' } },
    });

    expect(normalizeSettingsValues(fields, {})).toEqual({ withDefault: true, plain: false });
    expect(normalizeSettingsValues(fields, { withDefault: false, plain: true })).toEqual({
      withDefault: false,
      plain: true,
    });
  });
});

describe('partitionIssues', () => {
  it('path の先頭が項目に一致する指摘は項目へ、path が空か一致しない指摘はフォーム全体へ振り分ける', () => {
    const fields = readSettingsFields(schema);

    const { byField, general } = partitionIssues(fields, [
      { path: ['retries'], message: 'too big' },
      { path: ['tags', 1], message: 'bad tag' },
      { path: [], message: 'whole' },
      { path: ['unknown'], message: 'stray' },
    ]);

    expect(byField.get('retries')?.map((issue) => issue.message)).toEqual(['too big']);
    expect(byField.get('tags')?.map((issue) => issue.message)).toEqual(['bad tag']);
    expect(general.map((issue) => issue.message)).toEqual(['whole', 'stray']);
  });
});

describe('PluginSettingsFormView', () => {
  it('型ごとに対応する入力を描画し、ブラウザの制約検証の属性は付けない', () => {
    const view = PluginSettingsFormView(baseProps);

    expect(inputById(view, 'p-endpoint')).toMatchObject({ type: 'url' });
    expect(inputById(view, 'p-endpoint')).not.toHaveProperty('required');
    expect(inputById(view, 'p-retries')).not.toHaveProperty('min');
    expect(inputById(view, 'p-retries')).toMatchObject({ type: 'number', step: 1 });
    expect(inputById(view, 'p-ratio')).toMatchObject({ type: 'number', step: 'any' });
    expect(inputById(view, 'p-notify')).toMatchObject({ type: 'checkbox' });
    expect(collect(view, 'select').map((props) => props.id)).toEqual(['p-mode']);
    expect(collect(view, 'textarea').map((props) => props.id)).toEqual(['p-tags']);
  });

  it('未保存の項目は default を表示し、保存済みの値があればそちらを表示する', () => {
    const initial = PluginSettingsFormView(baseProps);
    const saved = PluginSettingsFormView({ ...baseProps, values: { retries: 1, notify: false, mode: 'fast' } });

    expect(inputById(initial, 'p-retries').value).toBe('3');
    expect(inputById(initial, 'p-notify').checked).toBe(true);
    expect(collect(initial, 'select')[0]!.value).toBe('slow');
    expect(inputById(saved, 'p-retries').value).toBe('1');
    expect(inputById(saved, 'p-notify').checked).toBe(false);
    expect(collect(saved, 'select')[0]!.value).toBe('fast');
  });

  it('配列の項目は 1 行に 1 つとして表示し、入力を行の配列にして渡す', () => {
    const onChange = vi.fn();
    const view = PluginSettingsFormView({ ...baseProps, values: { tags: ['a', 'b'] }, onChange });

    const textarea = collect(view, 'textarea')[0]!;

    expect(textarea.value).toBe('a\nb');
    (textarea.onInput as (e: Event) => void)(typed('a\nb\n'));
    expect(onChange).toHaveBeenCalledWith({ tags: ['a', 'b', ''] });
  });

  it('数値の入力を空にすると値を消し、入力すると数値で渡す', () => {
    const onChange = vi.fn();
    const view = PluginSettingsFormView({ ...baseProps, values: { retries: 2, ratio: 0.5 }, onChange });

    (inputById(view, 'p-retries').onInput as (e: Event) => void)(typed(''));
    (inputById(view, 'p-ratio').onInput as (e: Event) => void)(typed('0.25'));

    expect(onChange).toHaveBeenNthCalledWith(1, { ratio: 0.5 });
    expect(onChange).toHaveBeenNthCalledWith(2, { retries: 2, ratio: 0.25 });
  });

  it('指摘を alert として描画する', () => {
    const view = PluginSettingsFormView({
      ...baseProps,
      issues: [{ path: ['retries'], message: 'too big' }, { path: [], message: 'whole' }],
    });

    const alerts = collect(view, 'p').filter((props) => props.role === 'alert');

    expect(alerts.map((props) => textOf(props.children))).toEqual(['whole', 'too big']);
  });
});
