import { describe, expect, it } from 'vitest';

import { remoteAcctOf } from './acct.ts';

describe('remoteAcctOf', () => {
  it('url のホストを使って 名前@ホスト にする', () => {
    expect(remoteAcctOf({
      username: 'bob',
      url: 'https://social.example/@bob',
      uri: 'https://other.example/users/bob',
    })).toBe('bob@social.example');
  });

  it('url が無いときは uri のホストを使う', () => {
    expect(remoteAcctOf({ username: 'bob', url: null, uri: 'https://other.example/users/bob' }))
      .toBe('bob@other.example');
  });

  it('username が無ければ null にする', () => {
    expect(
      remoteAcctOf({ username: null, url: 'https://social.example/@bob', uri: 'https://social.example/users/bob' }),
    )
      .toBeNull();
    expect(remoteAcctOf({ username: undefined, url: null, uri: 'https://social.example/users/bob' })).toBeNull();
  });

  it('uri も url も解析できなければ null にする', () => {
    expect(remoteAcctOf({ username: 'bob', url: 'not a url', uri: 'also not a url' })).toBeNull();
  });
});
