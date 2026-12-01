import { describe, expect, it } from 'vitest';

import { InstanceSettings } from '../../domain/instanceSettings/instanceSettings.ts';
import { buildWebAppManifest } from './webAppManifest.ts';

const settingsOf = (siteName: string) =>
  InstanceSettings.orThrow({
    siteName,
    siteDescription: '説明',
    aboutText: '',
    timeZone: 'UTC',
    locale: 'ja',
  });

describe('buildWebAppManifest', () => {
  it('name、short_name、description に設定を使う', () => {
    expect(buildWebAppManifest(settingsOf('My Site'))).toMatchObject({
      name: 'My Site',
      short_name: 'My Site',
      description: '説明',
    });
  });

  it('short_name は 12 文字までにして、サロゲートペアを分けない', () => {
    const manifest = buildWebAppManifest(settingsOf('あいうえおかきくけこ😀🙂さしすせそ'));

    expect(manifest.name).toBe('あいうえおかきくけこ😀🙂さしすせそ');
    expect(manifest.short_name).toBe('あいうえおかきくけこ😀🙂');
  });
});
