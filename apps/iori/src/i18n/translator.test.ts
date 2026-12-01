import { describe, expect, it } from 'vitest';

import { InstanceLocale } from '../domain/instanceSettings/instanceSettings.ts';
import { jaMessages } from './messages.ja.ts';
import { messagesByLocale } from './messages.ts';
import { createTranslator } from './translator.ts';

describe('createTranslator', () => {
  it('locale の辞書から、キーの文言を返す', () => {
    const t = createTranslator('ja');

    expect(t('settingsView.title')).toBe(jaMessages['settingsView.title']);
  });

  it('{name} の位置に、渡した値を差し込む', () => {
    const t = createTranslator('ja');

    expect(t('profileSettings.blueskySyncFailed', { reason: '通信エラー' })).toBe(
      'こちらのプロフィールは保存しましたが、Bluesky には反映できませんでした（通信エラー）',
    );
  });

  it('数値も文字列にして差し込む', () => {
    const t = createTranslator('ja');

    expect(t('profileSettings.blueskySyncFailed', { reason: 404 })).toContain('（404）');
  });

  it('差し込みの値が無いとき、{name} をそのまま残す', () => {
    const t = createTranslator('ja');

    expect(t('profileSettings.blueskySyncFailed')).toContain('（{reason}）');
    expect(t('profileSettings.blueskySyncFailed', {})).toContain('（{reason}）');
    expect(t('profileSettings.blueskySyncFailed', { other: 'x' })).toContain('（{reason}）');
  });

  it('文言に無い名前の値は使わない', () => {
    const t = createTranslator('ja');

    expect(t('settingsView.title', { reason: 'x' })).toBe(jaMessages['settingsView.title']);
  });
});

describe('messagesByLocale', () => {
  it.each(InstanceLocale.values)('locale %s の辞書を引ける', (locale) => {
    expect(messagesByLocale[locale]).toBeDefined();
    expect(createTranslator(locale)('settingsView.title')).toBe(messagesByLocale[locale]['settingsView.title']);
  });

  it('ja の辞書は日本語の辞書を使う', () => {
    expect(messagesByLocale.ja).toBe(jaMessages);
  });
});
