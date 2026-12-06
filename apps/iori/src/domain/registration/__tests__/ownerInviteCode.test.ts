import { describe, expect, it } from 'vitest';

import { InviteToken } from '../inviteToken.ts';
import { OwnerInviteCode } from '../ownerInviteCode.ts';

describe('OwnerInviteCode', () => {
  describe('hashConfigured', () => {
    it.each([undefined, '', ' ', '  \t\n'])('設定が %j なら、未設定として undefined を返す', async (configured) => {
      expect(await OwnerInviteCode.hashConfigured(configured)).toBeUndefined();
    });

    it('設定があれば、招待トークンと同じ SHA-256 のハッシュにする', async () => {
      expect(await OwnerInviteCode.hashConfigured('owner-code')).toBe(await InviteToken.hash('owner-code'));
    });
  });

  describe('hashConfigured と matches', () => {
    it.each(['owner-code\n', '\nowner-code', '  owner-code  ', '\towner-code\r\n'])(
      '設定値が %j のように前後に空白や改行を含んでも、改行のないコードと一致する',
      async (configured) => {
        const expected = await OwnerInviteCode.hashConfigured(configured);

        expect(expected).toBeDefined();
        expect(await OwnerInviteCode.matches(expected!, 'owner-code')).toBe(true);
      },
    );

    it('入力側のコードは trim しないので、前後に空白があれば一致しない', async () => {
      const expected = await OwnerInviteCode.hashConfigured('owner-code');

      expect(await OwnerInviteCode.matches(expected!, ' owner-code')).toBe(false);
      expect(await OwnerInviteCode.matches(expected!, 'owner-code\n')).toBe(false);
    });
  });

  describe('matches', () => {
    it('同じコードなら true を返す', async () => {
      const expected = await InviteToken.hash('owner-code');

      expect(await OwnerInviteCode.matches(expected, 'owner-code')).toBe(true);
    });

    it.each(['', 'owner-cod', 'owner-code ', 'Owner-code', 'owner-code-2'])(
      '違うコード %j なら false を返す',
      async (input) => {
        const expected = await InviteToken.hash('owner-code');

        expect(await OwnerInviteCode.matches(expected, input)).toBe(false);
      },
    );
  });
});
