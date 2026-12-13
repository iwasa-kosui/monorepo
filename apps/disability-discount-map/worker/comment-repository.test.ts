import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

import { Comment, type CommentInput } from '../src/domain/comment.ts';
import { CommentRepository, migrate, type SqlLike } from './comment-repository.ts';

const sqlite = (): SqlLike => {
  const db = new DatabaseSync(':memory:');
  return {
    exec: (query, ...bindings) => {
      const stmt = db.prepare(query);
      const isRead = /^\s*SELECT/i.test(query);
      const rows = isRead ? stmt.all(...(bindings as never[])) : (stmt.run(...(bindings as never[])), []);
      return { toArray: () => rows as Record<string, unknown>[] };
    },
  };
};

const setup = (): SqlLike => {
  const sql = sqlite();
  migrate(sql);
  return sql;
};

const make = (id: string, at: string, placeId = 'node/1') => {
  const r = Comment.parseInput({ placeId, body: '無料でした' });
  if (!r.success) throw new Error('invalid');
  return Comment.create(r.data satisfies CommentInput, id, new Date(at));
};
const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const ID3 = '33333333-3333-4333-8333-333333333333';

describe('CommentRepository', () => {
  it('その場所のコメントだけを新しい順に返す', () => {
    const sql = setup();
    CommentRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    CommentRepository.insert(sql, make(ID2, '2026-12-02T00:00:00Z'), 'a');
    CommentRepository.insert(sql, make(ID3, '2026-12-03T00:00:00Z', 'node/2'), 'a');
    expect(CommentRepository.listByPlace(sql, 'node/1').map((c) => c.id)).toEqual([ID2, ID1]);
    expect(CommentRepository.listByPlace(sql, 'node/2').map((c) => c.id)).toEqual([ID3]);
  });

  it('migrate を何度呼んでもよい', () => {
    const sql = setup();
    expect(() => migrate(sql)).not.toThrow();
  });

  it('同じ人の最近のコメントを数える', () => {
    const sql = setup();
    CommentRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    CommentRepository.insert(sql, make(ID2, '2026-12-02T00:00:00Z', 'node/2'), 'b');
    expect(CommentRepository.countRecentByIp(sql, 'a', new Date('2026-11-30T00:00:00Z'))).toBe(1);
    expect(CommentRepository.countRecentByIp(sql, 'a', new Date('2026-12-01T12:00:00Z'))).toBe(0);
  });

  it('別々の 3 人に通報されたら非表示にする。同じ人の通報は 1 回と数える', () => {
    const sql = setup();
    CommentRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    const now = new Date();
    CommentRepository.report(sql, ID1, 'x', now);
    CommentRepository.report(sql, ID1, 'x', now);
    CommentRepository.report(sql, ID1, 'y', now);
    expect(CommentRepository.listByPlace(sql, 'node/1')).toHaveLength(1);
    CommentRepository.report(sql, ID1, 'z', now);
    expect(CommentRepository.listByPlace(sql, 'node/1')).toHaveLength(0);
  });

  it('無いコメントへの通報や削除は false', () => {
    const sql = setup();
    expect(CommentRepository.report(sql, ID1, 'x', new Date())).toBe(false);
    expect(CommentRepository.remove(sql, ID1)).toBe(false);
  });

  it('削除する', () => {
    const sql = setup();
    CommentRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    expect(CommentRepository.remove(sql, ID1)).toBe(true);
    expect(CommentRepository.listByPlace(sql, 'node/1')).toHaveLength(0);
  });
});
