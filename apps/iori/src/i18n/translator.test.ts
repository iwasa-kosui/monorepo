import { describe, expect, expectTypeOf, it } from 'vitest';

import { jaMessages } from './messages.ja.ts';
import { createTranslator, type MessagePlaceholders } from './translator.ts';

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

    // @ts-expect-error 差し込みの引数を渡し忘れている
    expect(t('profileSettings.blueskySyncFailed')).toContain('（{reason}）');
    // @ts-expect-error 必要な名前の値が無い
    expect(t('profileSettings.blueskySyncFailed', {})).toContain('（{reason}）');
    // @ts-expect-error 文言に無い名前だけを渡している
    expect(t('profileSettings.blueskySyncFailed', { other: 'x' })).toContain('（{reason}）');
  });

  it('文言に無い名前の値は使わない', () => {
    const t = createTranslator('ja');

    // @ts-expect-error 差し込みの無いキーに引数を渡している
    expect(t('settingsView.title', { reason: 'x' })).toBe(jaMessages['settingsView.title']);
  });
});

describe('Translator の型', () => {
  const t = createTranslator('ja');

  it('文言の {name} から、差し込みの名前を取り出す', () => {
    expectTypeOf<MessagePlaceholders<'profileSettings.blueskySyncFailed'>>().toEqualTypeOf<'reason'>();
    expectTypeOf<MessagePlaceholders<'settingsView.title'>>().toEqualTypeOf<never>();
  });

  it('差し込みのあるキーは、その名前の値を必須にする', () => {
    expectTypeOf(t('profileSettings.blueskySyncFailed', { reason: 'x' })).toEqualTypeOf<string>();
    expectTypeOf(t('profileSettings.blueskySyncFailed', { reason: 404 })).toEqualTypeOf<string>();
  });

  it('差し込みの無いキーは、引数を渡せない', () => {
    expectTypeOf(t('settingsView.title')).toEqualTypeOf<string>();
  });

  it('名前の綴りの誤りと渡し忘れを型エラーにする', () => {
    // @ts-expect-error 名前の綴りが誤っている
    t('profileSettings.blueskySyncFailed', { reson: 'x' });
    // @ts-expect-error 引数を渡し忘れている
    t('profileSettings.blueskySyncFailed');
    // @ts-expect-error 値の型が string でも number でもない
    t('profileSettings.blueskySyncFailed', { reason: undefined });
    // @ts-expect-error 差し込みの無いキーに引数を渡している
    t('settingsView.title', {});
    // @ts-expect-error 辞書に無いキーを渡している
    t('settingsView.unknown');
  });
});
