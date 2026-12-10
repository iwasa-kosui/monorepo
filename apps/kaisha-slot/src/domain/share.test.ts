import { describe, expect, it } from 'vitest';

import { blueskyIntentUrl, plainShareText, shareText, SITE_URL, xIntentUrl } from './share.ts';

describe('shareText', () => {
  it('当たった直後は、社名と回転数を書く', () => {
    expect(shareText({ hit: 'カラクリ', games: 7, found: 2, total: 13 })).toBe(
      '株式会社カラクリが7回転目でそろった（2/13社）',
    );
  });

  it('当たっていなくても、そろえた社名があれば数を書く', () => {
    expect(shareText({ hit: undefined, games: 12, found: 3, total: 13 })).toBe(
      '社名スロットで3/13社そろえた（12回転）',
    );
  });

  it('まだ何もそろえていなければ、スロットの紹介にする', () => {
    expect(shareText({ hit: undefined, games: 0, found: 0, total: 13 })).toBe(
      '「カ」ではじまる実在の社名をそろえるスロット',
    );
  });
});

describe('投稿画面の URL', () => {
  it('X には本文・URL・ハッシュタグを別々に渡す', () => {
    const url = new URL(xIntentUrl('本文'));
    expect(url.origin + url.pathname).toBe('https://x.com/intent/tweet');
    expect(url.searchParams.get('text')).toBe('本文');
    expect(url.searchParams.get('url')).toBe(SITE_URL);
    expect(url.searchParams.get('hashtags')).toBe('社名スロット');
  });

  it('Bluesky には本文にハッシュタグと URL を足して渡す', () => {
    const url = new URL(blueskyIntentUrl('本文'));
    expect(url.origin + url.pathname).toBe('https://bsky.app/intent/compose');
    expect(url.searchParams.get('text')).toBe(`本文\n#社名スロット\n${SITE_URL}`);
  });

  it('コピー用の文は1行にまとめる', () => {
    expect(plainShareText('本文')).toBe(`本文 #社名スロット ${SITE_URL}`);
  });
});
