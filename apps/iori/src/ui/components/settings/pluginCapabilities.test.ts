import { describe, expect, it } from 'vitest';

import { describePluginCapabilities } from './pluginCapabilities.ts';

describe('describePluginCapabilities', () => {
  it('capabilities が空のときは、何も表示しない', () => {
    expect(describePluginCapabilities([])).toBeUndefined();
  });

  it('fetch を、利用者に分かる言葉で表示する', () => {
    expect(describePluginCapabilities(['fetch'])).toContain('外部への HTTP リクエスト');
  });

  it('db を、iori のデータベースの読み書きとして表示し、複数あるときは並べる', () => {
    expect(describePluginCapabilities(['fetch', 'db'])).toBe(
      'このプラグインが使う機能: 外部への HTTP リクエスト、iori のデータベースの読み書き',
    );
  });

  it('core.read を、投稿とタイムラインの読み取りとして表示する', () => {
    expect(describePluginCapabilities(['core.read'])).toBe(
      'このプラグインが使う機能: iori の投稿とタイムラインの読み取り',
    );
  });
});
