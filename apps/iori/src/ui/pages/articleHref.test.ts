import { describe, expect, it } from 'vitest';

import { articleHref } from './articleHref.ts';

describe('articleHref', () => {
  it('記事ごとの著者名があれば、ページの著者名より優先する', () => {
    expect(articleHref({ articleId: 'a1', authorUsername: 'alice' }, 'bob')).toBe('/users/alice/articles/a1');
  });

  it('記事に著者名が無ければ、ページの著者名でリンクを作る', () => {
    expect(articleHref({ articleId: 'a1' }, 'bob')).toBe('/users/bob/articles/a1');
  });

  it('著者名に含まれる特殊文字をエンコードする', () => {
    expect(articleHref({ articleId: 'a1', authorUsername: 'a/b?c#d' }, null)).toBe(
      '/users/a%2Fb%3Fc%23d/articles/a1',
    );
  });
});
