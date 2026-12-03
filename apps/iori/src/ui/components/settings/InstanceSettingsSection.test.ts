import { describe, expect, it } from 'vitest';

import { createTranslator } from '../../../i18n/translator.ts';
import { InstanceSettingsView } from './InstanceSettingsSection.tsx';

const baseProps: Parameters<typeof InstanceSettingsView>[0] = {
  t: createTranslator('ja'),
  settings: {
    siteName: 'My Site',
    siteDescription: '説明',
    aboutText: '',
    timeZone: 'UTC',
    locale: 'ja',
    botPersona: '',
  },
  isLoaded: false,
  loadFailed: false,
  isSaving: false,
  savedMessage: undefined,
  errorText: undefined,
  timeZones: [],
  onChange: () => {},
  onSave: () => {},
};

const collectControls = (node: unknown): readonly Record<string, unknown>[] => {
  if (Array.isArray(node)) return node.flatMap(collectControls);
  if (typeof node !== 'object' || node === null || !('tag' in node)) return [];
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') {
    return [props, ...collectControls(children)];
  }
  if (typeof tag === 'function') return collectControls(tag({ ...props, children }));
  return collectControls(children);
};

describe('InstanceSettingsView', () => {
  it('読み込み前は、すべての入力欄と保存ボタンを無効にする', () => {
    const controls = collectControls(InstanceSettingsView(baseProps));

    expect(controls).toHaveLength(7);
    expect(controls.every((control) => control.disabled === true)).toBe(true);
  });

  it('読み込みに失敗したときは、入力欄と保存ボタンを無効のままにする', () => {
    const controls = collectControls(InstanceSettingsView({ ...baseProps, loadFailed: true }));

    expect(controls.every((control) => control.disabled === true)).toBe(true);
  });

  it('読み込み後は、入力欄と保存ボタンを有効にする', () => {
    const controls = collectControls(InstanceSettingsView({ ...baseProps, isLoaded: true }));

    expect(controls.every((control) => control.disabled === false)).toBe(true);
  });
});
