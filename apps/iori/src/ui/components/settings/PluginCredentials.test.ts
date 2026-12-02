import { describe, expect, it, vi } from 'vitest';

import { PluginActorSecretsView, PluginInstanceSecretsView, secretsProblemText } from './PluginCredentials.tsx';

const baseProps: Parameters<typeof PluginActorSecretsView>[0] = {
  idPrefix: 'p',
  secrets: [
    { name: 'API_TOKEN', isSet: true },
    { name: 'WEBHOOK_KEY', isSet: false },
  ],
  drafts: {},
  busyName: undefined,
  problem: undefined,
  errorText: undefined,
  onDraft: () => {},
  onSave: () => {},
  onRemove: () => {},
};

const collect = (node: unknown, tagName: string): readonly Record<string, unknown>[] => {
  if (Array.isArray(node)) return node.flatMap((child) => collect(child, tagName));
  if (typeof node !== 'object' || node === null || !('tag' in node)) return [];
  const { tag, props, children } = node as { tag: unknown; props: Record<string, unknown>; children: unknown };
  if (tag === tagName) return [{ ...props, children }];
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

describe('PluginActorSecretsView', () => {
  it('読み込み前で問題もないときは、何も描画しない', () => {
    expect(PluginActorSecretsView({ ...baseProps, secrets: undefined })).toBeNull();
  });

  it('値の入力欄は password 型で、値を表示し直さない', () => {
    const inputs = collect(PluginActorSecretsView(baseProps), 'input');

    expect(inputs.map((input) => input.type)).toEqual(['password', 'password']);
    expect(inputs.map((input) => input.value)).toEqual(['', '']);
  });

  it('削除ボタンは設定済みの秘密値にだけ置き、操作でその名前の削除を依頼する', () => {
    const onRemove = vi.fn();

    const view = PluginActorSecretsView({ ...baseProps, onRemove });
    const removes = collect(view, 'button').filter((button) => textOf(button.children).trim() === '削除');

    expect(removes).toHaveLength(1);
    (removes[0]!.onClick as () => void)();
    expect(onRemove).toHaveBeenCalledWith('API_TOKEN');
  });

  it('設定済みと未設定を、秘密値ごとに出し分ける', () => {
    const text = textOf(PluginActorSecretsView(baseProps));

    expect(text.match(/未設定/g)).toHaveLength(1);
    expect(text.match(/設定済み/g)).toHaveLength(1);
  });

  it('入力が空の秘密値は保存できず、入力した秘密値の保存はその名前と共に依頼する', () => {
    const onSave = vi.fn();

    const view = PluginActorSecretsView({ ...baseProps, drafts: { WEBHOOK_KEY: 'v' }, onSave });
    const saves = collect(view, 'button').filter((button) => textOf(button.children).trim() === '保存');

    expect(saves.map((button) => button.disabled)).toEqual([true, false]);
    (saves[1]!.onClick as () => void)();
    expect(onSave).toHaveBeenCalledWith('WEBHOOK_KEY');
  });

  it('保存や削除の処理中は、どのボタンも押せない', () => {
    const buttons = collect(
      PluginActorSecretsView({ ...baseProps, drafts: { WEBHOOK_KEY: 'v' }, busyName: 'API_TOKEN' }),
      'button',
    );

    expect(buttons.every((button) => button.disabled === true)).toBe(true);
  });

  it('暗号鍵が使えない 503 のときは、暗号鍵の問題を警告として描画し、値の長さの問題とは別の文言にする', () => {
    const alerts = collect(PluginActorSecretsView({ ...baseProps, problem: 'unavailable' }), 'p')
      .filter((paragraph) => paragraph.role === 'alert');

    expect(alerts.map((alert) => textOf(alert.children))).toEqual([secretsProblemText('unavailable')]);
    expect(secretsProblemText('unavailable')).toContain('暗号鍵');
    expect(secretsProblemText('unavailable')).not.toBe(secretsProblemText('invalid'));
  });

  it('読み込みで 503 を受けて一覧がなくても、問題を描画する', () => {
    const view = PluginActorSecretsView({ ...baseProps, secrets: undefined, problem: 'unavailable' });

    expect(textOf(view)).toContain(secretsProblemText('unavailable'));
  });
});

describe('PluginInstanceSecretsView', () => {
  const secrets = [
    { name: 'API_TOKEN', envName: 'IORI_PLUGIN_ALPHA_API_TOKEN', isSet: true },
    { name: 'WEBHOOK_KEY', envName: 'IORI_PLUGIN_ALPHA_WEBHOOK_KEY', isSet: false },
  ];

  it('読み込み前は、何も描画しない', () => {
    expect(PluginInstanceSecretsView({ secrets: undefined })).toBeNull();
  });

  it('各行に Worker の secret の名前を出し、入力欄もボタンも置かない', () => {
    const view = PluginInstanceSecretsView({ secrets });
    const text = textOf(view);

    expect(text).toContain('IORI_PLUGIN_ALPHA_API_TOKEN');
    expect(text).toContain('IORI_PLUGIN_ALPHA_WEBHOOK_KEY');
    expect(collect(view, 'input')).toHaveLength(0);
    expect(collect(view, 'button')).toHaveLength(0);
  });

  it('補足は未設定の行にだけ出す', () => {
    const text = textOf(PluginInstanceSecretsView({ secrets }));

    expect(text.match(/運用者が Worker の secret/g)).toHaveLength(1);
  });
});
