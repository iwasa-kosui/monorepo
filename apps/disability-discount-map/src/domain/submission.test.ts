import { describe, expect, it } from 'vitest';

import { Submission } from './submission.ts';

const valid = {
  name: ' テスト美術館 ',
  genre: 'museum',
  lat: 35,
  lon: 139,
  target: 'both',
  discount: '無料',
  note: '手帳の提示が必要',
};

describe('Submission.parseInput', () => {
  it('前後の空白を落とす', () => {
    const r = Submission.parseInput(valid);
    expect(r.success && r.data.name).toBe('テスト美術館');
  });
  it('URL は書けない', () => {
    expect(Submission.parseInput({ ...valid, note: '詳しくは https://spam.example' }).success).toBe(false);
    expect(Submission.parseInput({ ...valid, name: 'www.spam' }).success).toBe(false);
  });
  it('長すぎる名前は弾く', () => {
    expect(Submission.parseInput({ ...valid, name: 'あ'.repeat(61) }).success).toBe(false);
  });
  it('空の名前は弾く', () => {
    expect(Submission.parseInput({ ...valid, name: '   ' }).success).toBe(false);
  });
  it('知らないジャンルは弾く', () => {
    expect(Submission.parseInput({ ...valid, genre: 'casino' }).success).toBe(false);
  });
});

describe('Submission.toPlace', () => {
  it('本人と介助者の両方の割引にする', () => {
    const r = Submission.parseInput(valid);
    if (!r.success) throw new Error('invalid');
    const place = Submission.toPlace(
      Submission.create(r.data, '11111111-1111-4111-8111-111111111111', new Date('2026-12-06T00:00:00Z')),
    );
    expect(place.id).toBe('submission/11111111-1111-4111-8111-111111111111');
    expect(place.discounts.map((d) => [d.target, d.origin, d.free])).toEqual([
      ['disabled', 'submission', true],
      ['assistant', 'submission', true],
    ]);
    expect(place.discounts[0]?.source).toBe('利用者の投稿（2026-12-06）');
  });
});

describe('Submission.schema', () => {
  it('廃止したジャンル（トイレ）の保存済み投稿は「その他」として読む', () => {
    const stored = {
      ...valid,
      genre: 'toilets',
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    const r = Submission.schema.safeParse(stored);
    expect(r.success && r.data.genre).toBe('other');
  });
  it('新しい投稿ではトイレを選べない', () => {
    expect(Submission.parseInput({ ...valid, genre: 'toilets' }).success).toBe(false);
  });
});
