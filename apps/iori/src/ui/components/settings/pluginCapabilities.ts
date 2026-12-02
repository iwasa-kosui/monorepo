import type { PluginCapability } from '@iwasa-kosui/iori-plugin-api';

const capabilityLabels = {
  fetch: '外部への HTTP リクエスト',
  db: 'iori のデータベースの読み書き',
  'core.read': 'iori の投稿とタイムラインの読み取り',
} as const satisfies Record<PluginCapability, string>;

export const describePluginCapabilities = (capabilities: readonly PluginCapability[]): string | undefined =>
  capabilities.length === 0
    ? undefined
    : `このプラグインが使う機能: ${capabilities.map((capability) => capabilityLabels[capability]).join('、')}`;
