import { describe, expect, it, vi } from 'vitest';

import { PluginsSettingsView } from './PluginsSettingsSection.tsx';

const baseProps: Parameters<typeof PluginsSettingsView>[0] = {
  plugins: [{ id: 'alpha', enabled: true }, { id: 'beta', enabled: false }],
  loadFailed: false,
  togglingIds: [],
  errorText: undefined,
  onToggle: () => {},
};

const collectCheckboxes = (node: unknown): readonly Record<string, unknown>[] => {
  if (Array.isArray(node)) return node.flatMap(collectCheckboxes);
  if (typeof node !== 'object' || node === null || !('tag' in node)) return [];
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  if (tag === 'input') return [props];
  if (typeof tag === 'function') return collectCheckboxes(tag({ ...props, children }));
  return collectCheckboxes(children);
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
    expect(onToggle).toHaveBeenCalledWith({ id: 'beta', enabled: false });
  });

  it('切り替え中のプラグインのチェックボックスだけを無効にする', () => {
    const boxes = collectCheckboxes(PluginsSettingsView({ ...baseProps, togglingIds: ['alpha'] }));

    expect(boxes.map((box) => box.disabled)).toEqual([true, false]);
  });
});
