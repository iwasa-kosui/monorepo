import { describe, expect, it } from 'vitest';

import { selectRelatedPosts } from './relatedPosts';

const post = (slug: string, date: string, themes: string[], extra: { private?: boolean; draft?: boolean } = {}) => ({
  slug,
  date,
  themes,
  ...extra,
});

describe('selectRelatedPosts', () => {
  const posts = [
    post('current', '2026-01-01', ['architecture', 'sre']),
    post('both-old', '2025-01-01', ['architecture', 'sre']),
    post('arch-new', '2026-02-01', ['architecture']),
    post('arch-old', '2024-01-01', ['architecture']),
    post('ts', '2026-03-01', ['typescript']),
    post('hidden', '2026-04-01', ['architecture', 'sre'], { private: true }),
    post('draft', '2026-04-01', ['architecture', 'sre'], { draft: true }),
  ];

  it('テーマの重なりが多い順、同じ重なりなら新しい順に並べ、自分自身と重ならない記事は除く', () => {
    const related = selectRelatedPosts(posts, { currentSlug: 'current', themes: ['architecture', 'sre'], maxCount: 5 });

    expect(related.map((p) => p.slug)).toEqual(['both-old', 'arch-new', 'arch-old']);
  });

  it('著者が選んだ記事を書いた順に先頭へ置き、テーマで選んだ記事と重複させない', () => {
    const related = selectRelatedPosts(posts, {
      currentSlug: 'current',
      themes: ['architecture', 'sre'],
      curated: ['ts', 'arch-old', 'ts'],
      maxCount: 4,
    });

    expect(related.map((p) => p.slug)).toEqual(['ts', 'arch-old', 'both-old', 'arch-new']);
  });

  it('限定公開・下書き・存在しない slug・自分自身は、著者が選んでいても並べない', () => {
    const related = selectRelatedPosts(posts, {
      currentSlug: 'current',
      themes: [],
      curated: ['hidden', 'draft', 'missing', 'current', 'ts'],
      maxCount: 5,
    });

    expect(related.map((p) => p.slug)).toEqual(['ts']);
  });

  it('maxCount を超えて並べない', () => {
    const related = selectRelatedPosts(posts, { currentSlug: 'current', themes: ['architecture'], maxCount: 2 });

    expect(related).toHaveLength(2);
  });
});
