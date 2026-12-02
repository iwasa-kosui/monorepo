import { describe, expect, it, vi } from 'vitest';

import { PluginInstallationsSettingsView } from './PluginInstallationsSettingsSection.tsx';

const baseProps: Parameters<typeof PluginInstallationsSettingsView>[0] = {
  plugins: [
    {
      id: 'alpha',
      scope: 'actor',
      enabled: true,
      consecutiveFailures: 0,
      suspendedUntil: null,
      hasInstanceSettings: false,
      instanceSettingsValid: true,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    },
    {
      id: 'beta',
      scope: 'instance',
      enabled: false,
      consecutiveFailures: 0,
      suspendedUntil: null,
      hasInstanceSettings: true,
      instanceSettingsValid: false,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    },
  ],
  rejected: [{ id: 'gamma', reasons: ['apiVersion "^9.0.0" does not accept the plugin API version of this iori'] }],
  loadFailed: false,
  togglingIds: [],
  openSettingsIds: [],
  errorText: undefined,
  onToggle: () => {},
  onToggleSettings: () => {},
  onSettingsSaved: () => {},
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

describe('PluginInstallationsSettingsView', () => {
  it('プラグインも除外も 0 件のときは、何も描画しない', () => {
    expect(PluginInstallationsSettingsView({ ...baseProps, plugins: [], rejected: [] })).toBeNull();
  });

  it('読み込み前は、何も描画しない', () => {
    expect(PluginInstallationsSettingsView({ ...baseProps, plugins: undefined })).toBeNull();
  });

  it('除外されたプラグインだけがあるときは、その id と理由を描画する', () => {
    const text = textOf(PluginInstallationsSettingsView({ ...baseProps, plugins: [] }));

    expect(text).toContain('gamma');
    expect(text).toContain('does not accept the plugin API version');
  });

  it('プラグインごとにチェックボックスを置き、有効状態を反映して、操作で切り替えを依頼する', () => {
    const onToggle = vi.fn();

    const boxes = collect(PluginInstallationsSettingsView({ ...baseProps, onToggle }), 'input');

    expect(boxes.map((box) => box.checked)).toEqual([true, false]);
    (boxes[1]!.onChange as () => void)();
    expect(onToggle).toHaveBeenCalledWith({
      id: 'beta',
      scope: 'instance',
      enabled: false,
      consecutiveFailures: 0,
      suspendedUntil: null,
      hasInstanceSettings: true,
      instanceSettingsValid: false,
      hasInstanceSecrets: false,
      hasActorSecrets: false,
      capabilities: [],
    });
  });

  it('切り替え中のプラグインのチェックボックスだけを無効にする', () => {
    const boxes = collect(PluginInstallationsSettingsView({ ...baseProps, togglingIds: ['alpha'] }), 'input');

    expect(boxes.map((box) => box.disabled)).toEqual([true, false]);
  });

  it('設定を持つプラグインだけに設定ボタンを置き、操作で開閉を依頼する', () => {
    const onToggleSettings = vi.fn();

    const buttons = collect(PluginInstallationsSettingsView({ ...baseProps, onToggleSettings }), 'button');

    expect(buttons).toHaveLength(1);
    (buttons[0]!.onClick as () => void)();
    expect(onToggleSettings).toHaveBeenCalledWith(expect.objectContaining({ id: 'beta' }));
  });

  it('capabilities を宣言したプラグインについてだけ、その機能を描画する', () => {
    const [alpha, beta] = baseProps.plugins!;
    const plugins = [{ ...alpha!, capabilities: ['fetch' as const] }, beta!];

    const text = textOf(PluginInstallationsSettingsView({ ...baseProps, plugins }));

    expect(text.match(/外部への HTTP リクエスト/g)).toHaveLength(1);
  });

  it('設定が検証に通らないプラグインについてだけ、止まっていることを描画する', () => {
    const text = textOf(PluginInstallationsSettingsView(baseProps));

    expect(text.match(/止まっています/g)).toHaveLength(1);
  });

  it('設定の項目がなくても、秘密値を持つプラグインには設定ボタンを置く', () => {
    const plugins = [{
      id: 'alpha',
      scope: 'instance' as const,
      enabled: true,
      consecutiveFailures: 0,
      suspendedUntil: null,
      hasInstanceSettings: false,
      instanceSettingsValid: true,
      hasInstanceSecrets: true,
      hasActorSecrets: false,
      capabilities: [],
    }];

    expect(collect(PluginInstallationsSettingsView({ ...baseProps, plugins }), 'button')).toHaveLength(1);
  });
});
