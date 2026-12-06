import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

import { Submission } from '../src/domain/submission.ts';
import { migrate, type SqlLike, SubmissionRepository } from './submission-repository.ts';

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

const input = {
  name: 'テスト美術館',
  genre: 'museum' as const,
  lat: 35,
  lon: 139,
  target: 'both' as const,
  discount: '無料',
  note: '',
};
const make = (id: string, at: string) => Submission.create(input, id, new Date(at));
const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';

describe('SubmissionRepository', () => {
  it('保存した投稿を新しい順に返す', () => {
    const sql = sqlite();
    migrate(sql);
    SubmissionRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    SubmissionRepository.insert(sql, make(ID2, '2026-12-02T00:00:00Z'), 'a');
    expect(SubmissionRepository.list(sql).map((s) => s.id)).toEqual([ID2, ID1]);
  });

  it('同じ人の最近の投稿を数える', () => {
    const sql = sqlite();
    migrate(sql);
    SubmissionRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    SubmissionRepository.insert(sql, make(ID2, '2026-12-02T00:00:00Z'), 'b');
    expect(SubmissionRepository.countRecentByIp(sql, 'a', new Date('2026-11-30T00:00:00Z'))).toBe(1);
    expect(SubmissionRepository.countRecentByIp(sql, 'a', new Date('2026-12-01T12:00:00Z'))).toBe(0);
  });

  it('別々の 3 人に通報されたら非表示にする。同じ人の通報は 1 回と数える', () => {
    const sql = sqlite();
    migrate(sql);
    SubmissionRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    const now = new Date();
    SubmissionRepository.report(sql, ID1, 'x', now);
    SubmissionRepository.report(sql, ID1, 'x', now);
    SubmissionRepository.report(sql, ID1, 'y', now);
    expect(SubmissionRepository.list(sql)).toHaveLength(1);
    SubmissionRepository.report(sql, ID1, 'z', now);
    expect(SubmissionRepository.list(sql)).toHaveLength(0);
  });

  it('無い投稿への通報や削除は false', () => {
    const sql = sqlite();
    migrate(sql);
    expect(SubmissionRepository.report(sql, ID1, 'x', new Date())).toBe(false);
    expect(SubmissionRepository.remove(sql, ID1)).toBe(false);
  });

  it('削除する', () => {
    const sql = sqlite();
    migrate(sql);
    SubmissionRepository.insert(sql, make(ID1, '2026-12-01T00:00:00Z'), 'a');
    expect(SubmissionRepository.remove(sql, ID1)).toBe(true);
    expect(SubmissionRepository.list(sql)).toHaveLength(0);
  });
});
