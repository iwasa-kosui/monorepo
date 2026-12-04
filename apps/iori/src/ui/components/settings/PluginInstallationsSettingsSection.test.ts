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
      hasEventHandlers: false,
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
      hasEventHandlers: false,
      capabilities: [],
    },
  ],
  rejected: [{ id: 'gamma', reasons: ['apiVersion "^9.0.0" does not accept the plugin API version of this iori'] }],
  loadFailed: false,
  togglingIds: [],
  resumingIds: [],
  openSettingsIds: [],
  errorText: undefined,
  onToggle: () => {},
  onResume: () => {},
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
      hasEventHandlers: false,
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
      hasEventHandlers: false,
      capabilities: [],
    }];

    expect(collect(PluginInstallationsSettingsView({ ...baseProps, plugins }), 'button')).toHaveLength(1);
  });

  const eventHandlers = {
    alpha: {
      status: 'loaded' as const,
      body: {
        handlers: [
          {
            name: 'on-post',
            events: ['post.created'],
            hasCursor: true,
            confirmed: { occurredAt: '2026-01-01T00:00:00.000Z', eventId: 'a' },
            delayMs: 90_000,
            consecutiveFailures: 2,
            inFlight: false,
            inFlightSince: null,
          },
          {
            name: 'on-like',
            events: ['like.localLikeCreated'],
            hasCursor: false,
            confirmed: null,
            delayMs: null,
            consecutiveFailures: 0,
            inFlight: false,
            inFlightSince: null,
          },
        ],
        failures: [
          {
            id: 'f2',
            handlerName: 'on-post',
            reason: 'skippedByArchive',
            skippedFrom: { occurredAt: '2026-01-01T00:00:00.000Z', eventId: 'a' },
            skippedTo: { occurredAt: '2026-01-02T00:00:00.000Z', eventId: '' },
            recordedAt: '2026-01-03T00:00:00.000Z',
          },
          {
            id: 'f1',
            handlerName: 'on-like',
            reason: 'skippedByArchive',
            skippedFrom: { occurredAt: '2025-12-01T00:00:00.000Z', eventId: 'b' },
            skippedTo: { occurredAt: '2025-12-02T00:00:00.000Z', eventId: '' },
            recordedAt: '2025-12-03T00:00:00.000Z',
          },
        ],
      },
    },
    beta: { status: 'loaded' as const, body: { handlers: [], failures: [] } },
  };

  const withEventHandlers = (): Parameters<typeof PluginInstallationsSettingsView>[0]['plugins'] => {
    const [alpha, beta] = baseProps.plugins!;
    return [{ ...alpha!, hasEventHandlers: true }, beta!];
  };

  it('hasEventHandlers が true のプラグインだけに、ハンドラの行と読み飛ばしの記録を、受け取った順に描画する', () => {
    const text = textOf(
      PluginInstallationsSettingsView({
        ...baseProps,
        plugins: withEventHandlers(),
        eventHandlers: { ...eventHandlers, beta: eventHandlers.alpha },
      }),
    );

    expect(text.match(/イベントの運用状態/g)).toHaveLength(1);
    expect(text.indexOf('on-post')).toBeLessThan(text.indexOf('on-like'));
    expect(text.match(/アーカイブによる読み飛ばし/g)).toHaveLength(2);
  });

  it('hasEventHandlers が true で運用状態の読み込みに失敗したプラグインだけに、失敗を描画する', () => {
    const text = textOf(
      PluginInstallationsSettingsView({
        ...baseProps,
        plugins: withEventHandlers(),
        eventHandlers: { alpha: { status: 'failed' }, beta: { status: 'failed' } },
      }),
    );

    expect(text.match(/運用状態を読み込めませんでした/g)).toHaveLength(1);
  });

  it('hasEventHandlers が false のプラグインには、運用状態を描画しない', () => {
    const text = textOf(PluginInstallationsSettingsView({ ...baseProps, eventHandlers }));

    expect(text).not.toContain('イベントの運用状態');
  });

  it('プラグイン単位の連続失敗回数を、プラグインごとに描画する', () => {
    const [alpha, beta] = baseProps.plugins!;
    const plugins = [{ ...alpha!, consecutiveFailures: 3 }, beta!];

    const text = textOf(PluginInstallationsSettingsView({ ...baseProps, plugins }));

    expect(text).toContain('プラグインの連続失敗回数: 3');
    expect(text).toContain('プラグインの連続失敗回数: 0');
  });

  it('停止中のプラグインにだけ停止の解除ボタンを置き、操作で解除を依頼する', () => {
    const onResume = vi.fn();
    const [alpha, beta] = baseProps.plugins!;
    const plugins = [{ ...alpha!, suspendedUntil: '2026-12-05T10:00:00.000Z' }, beta!];

    const buttons = collect(PluginInstallationsSettingsView({ ...baseProps, plugins, onResume }), 'button');

    expect(buttons.map((button) => button.disabled)).toEqual([false, undefined]);
    (buttons[0]!.onClick as () => void)();
    expect(onResume).toHaveBeenCalledWith(expect.objectContaining({ id: 'alpha' }));
  });

  it('解除中のプラグインの停止の解除ボタンを無効にする', () => {
    const [alpha, beta] = baseProps.plugins!;
    const plugins = [{ ...alpha!, suspendedUntil: '2026-12-05T10:00:00.000Z' }, beta!];

    const buttons = collect(
      PluginInstallationsSettingsView({ ...baseProps, plugins, resumingIds: ['alpha'] }),
      'button',
    );

    expect(buttons[0]!.disabled).toBe(true);
  });
});
