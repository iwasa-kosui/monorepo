import { describe, expect, it } from 'vitest';

import { placeIdFromUrl, placeUrl } from './share.ts';

describe('placeUrl', () => {
  it('場所の ID を検索パラメーターに入れる', () => {
    expect(placeUrl('node/123', 'https://example.com/')).toBe('https://example.com/?place=node%2F123');
  });
  it('ほかの検索パラメーターとハッシュは落とす', () => {
    expect(placeUrl('rule/a', 'https://example.com/map?x=1#list')).toBe('https://example.com/map?place=rule%2Fa');
  });
});

describe('placeIdFromUrl', () => {
  it('placeUrl で作った URL から ID を取り出せる', () => {
    expect(placeIdFromUrl(placeUrl('submission/abc-1', 'https://example.com/'))).toBe('submission/abc-1');
  });
  it('指定が無ければ undefined', () => {
    expect(placeIdFromUrl('https://example.com/')).toBeUndefined();
    expect(placeIdFromUrl('https://example.com/?place=')).toBeUndefined();
  });
});
