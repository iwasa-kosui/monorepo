import { describe, expect, it } from 'vitest';

import { parseCommentForm } from './comments.ts';

describe('parseCommentForm', () => {
  it('正しい入力はそのまま送れる形にする', () => {
    expect(parseCommentForm(' 無料でした ', 'node/1')).toEqual({
      ok: true,
      input: { placeId: 'node/1', body: '無料でした' },
    });
  });
  it('誤りを利用者に分かる言葉で返す', () => {
    expect(parseCommentForm('  ', 'node/1')).toEqual({ ok: false, error: 'コメントを書いてください' });
    expect(parseCommentForm('あ'.repeat(501), 'node/1')).toEqual({ ok: false, error: '500文字までにしてください' });
    expect(parseCommentForm('www.spam', 'node/1')).toEqual({ ok: false, error: 'URL は書けません' });
  });
});
