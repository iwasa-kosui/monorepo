import { describe, expect, it } from 'vitest';

import { describePluginCapabilities } from './pluginCapabilities.ts';

describe('describePluginCapabilities', () => {
  it('capabilities が空のときは、何も表示しない', () => {
    expect(describePluginCapabilities([])).toBeUndefined();
  });

  it('fetch を、利用者に分かる言葉で表示する', () => {
    expect(describePluginCapabilities(['fetch'])).toContain('外部への HTTP リクエスト');
  });
});
