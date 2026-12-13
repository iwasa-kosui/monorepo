import { describe, expect, it } from 'vitest';

import { Comment } from './comment.ts';

const valid = { placeId: 'node/123', body: ' 手帳を見せたら無料でした。\r\n特別展は対象外です ' };

describe('Comment.parseInput', () => {
  it('前後の空白を落とし、改行はそろえて残す', () => {
    const r = Comment.parseInput(valid);
    expect(r.success && r.data.body).toBe('手帳を見せたら無料でした。\n特別展は対象外です');
  });
  it('改行以外の制御文字は空白にする', () => {
    const r = Comment.parseInput({ ...valid, body: 'a\u0007b' });
    expect(r.success && r.data.body).toBe('a b');
  });
  it('URL は書けない', () => {
    expect(Comment.parseInput({ ...valid, body: '詳しくは https://spam.example' }).success).toBe(false);
    expect(Comment.parseInput({ ...valid, body: 'www.spam' }).success).toBe(false);
  });
  it('空や長すぎる本文は弾く', () => {
    expect(Comment.parseInput({ ...valid, body: '  \n ' }).success).toBe(false);
    expect(Comment.parseInput({ ...valid, body: 'あ'.repeat(501) }).success).toBe(false);
    expect(Comment.parseInput({ ...valid, body: 'あ'.repeat(500) }).success).toBe(true);
  });
  it('地図の場所の id でなければ弾く', () => {
    for (const placeId of ['facility/test', 'rule/abc', 'overture/11111111-1111-4111-8111-111111111111']) {
      expect(Comment.parseInput({ ...valid, placeId }).success).toBe(true);
    }
    for (const placeId of ['', '../admin', 'submission/11111111-1111-4111-8111-111111111111']) {
      expect(Comment.parseInput({ ...valid, placeId }).success).toBe(false);
    }
  });
});

describe('Comment.create', () => {
  it('id と日時を付ける', () => {
    const r = Comment.parseInput(valid);
    if (!r.success) throw new Error('invalid');
    const c = Comment.create(r.data, '11111111-1111-4111-8111-111111111111', new Date('2026-12-13T00:00:00Z'));
    expect(c).toMatchObject({ placeId: 'node/123', createdAt: '2026-12-13T00:00:00.000Z' });
  });
});
