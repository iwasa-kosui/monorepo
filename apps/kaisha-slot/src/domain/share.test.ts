import { describe, expect, it } from 'vitest';

import { blueskyIntentUrl, hitPageUrl, plainShareText, shareText, shareUrl, SITE_URL, xIntentUrl } from './share.ts';

const karakuri = { legalName: 'カラクリ株式会社', slug: 'karakuri' } as const;

describe('shareText', () => {
  it('当たった直後は、社名と回転数と収支を書く', () => {
    expect(shareText({ hit: karakuri, games: 7, found: 2, total: 10, balance: 59, slams: 0, complete: false })).toBe(
      'カラクリ株式会社が7回転目でそろった（2/10社、収支+59枚）',
    );
  });

  it('当たっていなくても、そろえた社名があれば数を書く', () => {
    expect(shareText({ hit: undefined, games: 12, found: 3, total: 10, balance: -12, slams: 0, complete: false })).toBe(
      'カガツクで3/10社そろえた（12回転、収支-12枚）',
    );
    expect(shareText({ hit: undefined, games: 9, found: 1, total: 10, balance: 0, slams: 0, complete: false })).toBe(
      'カガツクで1/10社そろえた（9回転、収支±0枚）',
    );
  });

  it('まだ何もそろえていなければ、スロットの紹介にする', () => {
    expect(shareText({ hit: undefined, games: 0, found: 0, total: 10, balance: 0, slams: 0, complete: false })).toBe(
      '「カ」ではじまる実在の社名をそろえるスロット',
    );
  });

  it('最後の1社でコンプリートしたら、それを書く', () => {
    expect(shareText({ hit: karakuri, games: 88, found: 10, total: 10, balance: 233, slams: 0, complete: true })).toBe(
      'カガツクで全10社コンプリート！最後はカラクリ株式会社（88回転、収支+233枚）',
    );
  });

  it('台パンした回数も書く', () => {
    expect(shareText({ hit: karakuri, games: 7, found: 2, total: 10, balance: 59, slams: 3, complete: false })).toBe(
      'カラクリ株式会社が7回転目でそろった（2/10社、収支+59枚、台パン3回）',
    );
    expect(shareText({ hit: undefined, games: 20, found: 0, total: 10, balance: -60, slams: 12, complete: false }))
      .toBe(
        'カガツクで台パン12回（20回転、収支-60枚）',
      );
  });
});

describe('shareUrl', () => {
  it('当たった直後は、その社名のページ', () => {
    expect(shareUrl({ hit: karakuri })).toBe(`${SITE_URL}hit/karakuri/`);
    expect(shareUrl({ hit: karakuri })).toBe(hitPageUrl('karakuri'));
  });

  it('それ以外はトップページ', () => {
    expect(shareUrl({ hit: undefined })).toBe(SITE_URL);
  });
});

describe('投稿画面の URL', () => {
  const url = hitPageUrl('karakuri');

  it('X には本文・URL・ハッシュタグを別々に渡す', () => {
    const intent = new URL(xIntentUrl('本文', url));
    expect(intent.origin + intent.pathname).toBe('https://x.com/intent/tweet');
    expect(intent.searchParams.get('text')).toBe('本文');
    expect(intent.searchParams.get('url')).toBe(url);
    expect(intent.searchParams.get('hashtags')).toBe('カガツク');
  });

  it('Bluesky には本文にハッシュタグと URL を足して渡す', () => {
    const intent = new URL(blueskyIntentUrl('本文', url));
    expect(intent.origin + intent.pathname).toBe('https://bsky.app/intent/compose');
    expect(intent.searchParams.get('text')).toBe(`本文\n#カガツク\n${url}`);
  });

  it('コピー用の文は1行にまとめる', () => {
    expect(plainShareText('本文', url)).toBe(`本文 #カガツク ${url}`);
  });
});
