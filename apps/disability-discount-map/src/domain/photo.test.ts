import { describe, expect, it } from 'vitest';

import { Photo } from './photo.ts';

describe('Photo', () => {
  it('作者の欄からタグを除く', () => {
    expect(Photo.cleanAuthor('<a href="//commons.wikimedia.org/wiki/User:A" title="User:A">A &amp; B</a>')).toBe(
      'A & B',
    );
  });
  it('長い作者名は切り詰める', () => {
    expect(Photo.cleanAuthor('あ'.repeat(100))).toHaveLength(60);
  });
  it('出典を書けば使えるライセンスだけを通す', () => {
    expect(Photo.isAllowedLicense('CC BY-SA 4.0')).toBe(true);
    expect(Photo.isAllowedLicense('CC0')).toBe(true);
    expect(Photo.isAllowedLicense('Public domain')).toBe(true);
    expect(Photo.isAllowedLicense('GFDL')).toBe(false);
    expect(Photo.isAllowedLicense('')).toBe(false);
  });
  it('出典の文を作る', () => {
    expect(Photo.credit({
      url: 'https://upload.wikimedia.org/a.jpg',
      thumb: 'https://upload.wikimedia.org/a-250.jpg',
      width: 640,
      height: 480,
      page: 'https://commons.wikimedia.org/wiki/File:A.jpg',
      author: '山田',
      license: 'CC BY 4.0',
    })).toBe('写真: 山田 / CC BY 4.0');
  });
});
