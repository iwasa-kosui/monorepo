import { afterEach, describe, expect, it, vi } from 'vitest';

import { readLocale, readSiteName, readTimeZone, readTranslator, saveInstanceSettings } from './instanceSettings.ts';

const documentWith = (siteName: string | undefined) =>
  ({ getElementById: () => ({ dataset: { siteName } }) }) as unknown as Document;

describe('readSiteName', () => {
  it('サーバーが殻に埋めたサイト名を返す', () => {
    expect(readSiteName(documentWith('My Site'), 'iori.example.com')).toBe('My Site');
  });

  it.each([undefined, ''])('サイト名が %j のとき、ホスト名を返す', (siteName) => {
    expect(readSiteName(documentWith(siteName), 'iori.example.com')).toBe('iori.example.com');
  });
});

const documentWithLocale = (locale: string | undefined) =>
  ({ getElementById: () => ({ dataset: { locale } }) }) as unknown as Document;

describe('readLocale', () => {
  it('サーバーが殻に埋めた言語を返す', () => {
    expect(readLocale(documentWithLocale('ja'))).toBe('ja');
  });

  it.each([undefined, '', 'xx'])('言語が %j のとき、ja を返す', (locale) => {
    expect(readLocale(documentWithLocale(locale))).toBe('ja');
  });

  it('#root が無いとき、ja を返す', () => {
    expect(readLocale({ getElementById: () => null } as unknown as Document)).toBe('ja');
  });
});

describe('readTranslator', () => {
  it('殻の言語の辞書で、キーの文言を返す', () => {
    expect(readTranslator(documentWithLocale('ja'))('settingsView.title')).toBe('設定');
  });
});

describe('readTimeZone', () => {
  const documentWithTimeZone = (timeZone: string | undefined) =>
    ({ getElementById: () => ({ dataset: { timeZone } }) }) as unknown as Document;

  it('サーバーが殻に埋めたタイムゾーンを返す', () => {
    expect(readTimeZone(documentWithTimeZone('Asia/Tokyo'))).toBe('Asia/Tokyo');
  });

  it.each([undefined, '', 'Not/AZone'])(
    'タイムゾーンが %j のとき、ブラウザに任せるため undefined を返す',
    (timeZone) => {
      expect(readTimeZone(documentWithTimeZone(timeZone))).toBeUndefined();
    },
  );
});

describe('saveInstanceSettings', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const settings = {
    siteName: 'My Site',
    siteDescription: '',
    aboutText: '',
    timeZone: 'UTC',
    locale: 'ja',
    botPersona: '',
  } as const;

  it.each([
    [400, '入力内容が正しくありません'],
    [403, '管理者だけ'],
    [500, '保存できませんでした'],
  ])('HTTP %i の失敗を、読める説明にして返す', async (status, expected) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status }));

    const outcome = await saveInstanceSettings(settings);

    expect(!outcome.ok && outcome.message).toContain(expected);
  });

  it('通信に失敗しても、例外を投げずに失敗を返す', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network');
    });

    const outcome = await saveInstanceSettings(settings);

    expect(outcome.ok).toBe(false);
  });
});
