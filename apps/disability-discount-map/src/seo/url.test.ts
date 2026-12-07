import { describe, expect, it } from 'vitest';

import { redirectToCanonical } from './url.ts';

describe('redirectToCanonical', () => {
  it('移る前のホストの GET は、パスとクエリを保って 301 で転送する', () => {
    const res = redirectToCanonical(new Request('https://disability-discount-map.kosui.workers.dev/discounts/?a=1'));
    expect(res?.status).toBe(301);
    expect(res?.headers.get('location')).toBe('https://disability.kosui.me/discounts/?a=1');
  });

  it('GET・HEAD 以外は、メソッドと本文を保つよう 308 で転送する', () => {
    const res = redirectToCanonical(
      new Request('https://disability-discount-map.kosui.workers.dev/api/submissions', { method: 'POST', body: '{}' }),
    );
    expect(res?.status).toBe(308);
    expect(res?.headers.get('location')).toBe('https://disability.kosui.me/api/submissions');
  });

  it('正式なホスト・プレビュー用の URL・手元の開発は転送しない', () => {
    for (
      const url of [
        'https://disability.kosui.me/',
        'https://abc123-disability-discount-map.kosui.workers.dev/',
        'http://localhost:8787/',
      ]
    ) {
      expect(redirectToCanonical(new Request(url))).toBeUndefined();
    }
  });
});
