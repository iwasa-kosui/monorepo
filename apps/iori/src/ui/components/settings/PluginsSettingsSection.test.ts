import { describe, expect, it, vi } from 'vitest';

import { PluginsSettingsView } from './PluginsSettingsSection.tsx';

const baseProps: Parameters<typeof PluginsSettingsView>[0] = {
  plugins: [
    {
      id: 'alpha',
      enabled: true,
      hasActorSettings: false,
      actorSettingsValid: true,
      hasActorSecrets: false,
      hasInstanceSecrets: false,
    },
    {
      id: 'beta',
      enabled: false,
      hasActorSettings: true,
      actorSettingsValid: false,
      hasActorSecrets: false,
      hasInstanceSecrets: false,
    },
  ],
  loadFailed: false,
  togglingIds: [],
  openSettingsIds: [],
  errorText: undefined,
  onToggle: () => {},
  onToggleSettings: () => {},
  onSettingsSaved: () => {},
};

const collectCheckboxes = (node: unknown): readonly Record<string, unknown>[] => {
  if (Array.isArray(node)) return node.flatMap(collectCheckboxes);
  if (typeof node !== 'object' || node === null || !('tag' in node)) return [];
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  if (tag === 'input') return [props];
  if (typeof tag === 'function') return collectCheckboxes(tag({ ...props, children }));
  return collectCheckboxes(children);
};

const collectButtons = (node: unknown): readonly Record<string, unknown>[] => {
  if (Array.isArray(node)) return node.flatMap(collectButtons);
  if (typeof node !== 'object' || node === null || !('tag' in node)) return [];
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  if (tag === 'button') return [props];
  if (typeof tag === 'function') return collectButtons(tag({ ...props, children }));
  return collectButtons(children);
};

describe('PluginsSettingsView', () => {
  it('プラグインが 0 件のときは、何も描画しない', () => {
    expect(PluginsSettingsView({ ...baseProps, plugins: [] })).toBeNull();
  });

  it('読み込み前は、何も描画しない', () => {
    expect(PluginsSettingsView({ ...baseProps, plugins: undefined })).toBeNull();
  });

  it('プラグインごとにチェックボックスを置き、有効状態を反映して、操作で切り替えを依頼する', () => {
    const onToggle = vi.fn();

    const boxes = collectCheckboxes(PluginsSettingsView({ ...baseProps, onToggle }));

    expect(boxes.map((box) => box.checked)).toEqual([true, false]);
    (boxes[1]!.onChange as () => void)();
    expect(onToggle).toHaveBeenCalledWith({
      id: 'beta',
      enabled: false,
      hasActorSettings: true,
      actorSettingsValid: false,
      hasActorSecrets: false,
      hasInstanceSecrets: false,
    });
  });

  it('切り替え中のプラグインのチェックボックスだけを無効にする', () => {
    const boxes = collectCheckboxes(PluginsSettingsView({ ...baseProps, togglingIds: ['alpha'] }));

    expect(boxes.map((box) => box.disabled)).toEqual([true, false]);
  });

  it('設定を持つプラグインだけに設定ボタンを置き、操作で開閉を依頼する', () => {
    const onToggleSettings = vi.fn();

    const buttons = collectButtons(PluginsSettingsView({ ...baseProps, onToggleSettings }));

    expect(buttons).toHaveLength(1);
    (buttons[0]!.onClick as () => void)();
    expect(onToggleSettings).toHaveBeenCalledWith(expect.objectContaining({ id: 'beta' }));
  });

  it('設定の項目がなくても、秘密値を持つプラグインには設定ボタンを置く', () => {
    const plugins = [{
      id: 'alpha',
      enabled: true,
      hasActorSettings: false,
      actorSettingsValid: true,
      hasActorSecrets: true,
      hasInstanceSecrets: false,
    }];

    expect(collectButtons(PluginsSettingsView({ ...baseProps, plugins }))).toHaveLength(1);
  });
});
