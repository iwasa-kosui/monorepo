import { describe, expect, it } from 'vitest';

import { Instant } from '../../instant/instant.ts';
import { UserId } from '../../user/userId.ts';
import { InviteToken } from '../inviteToken.ts';
import { RegistrationInvite } from '../registrationInvite.ts';

const DAY = 24 * 60 * 60 * 1000;
const issuedAt = Instant.orThrow(1_000_000);
const adminId = UserId.generate();
const memberId = UserId.generate();

const issue = async (token = InviteToken.generate()) =>
  RegistrationInvite.issue(issuedAt)({ createdBy: adminId, tokenHash: await InviteToken.hash(token) });

describe('InviteToken', () => {
  it('32 バイトの乱数を base64url にした 43 文字で、毎回異なる', () => {
    const tokens = [InviteToken.generate(), InviteToken.generate()];

    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokens[0]).not.toBe(tokens[1]);
  });

  it('SHA-256 の 16 進にハッシュし、同じ入力なら同じ値、トークンそのものは含まない', async () => {
    const token = InviteToken.generate();

    const first = await InviteToken.hash(token);
    const second = await InviteToken.hash(token);

    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toBe(first);
    expect(first).not.toContain(token);
    expect(await InviteToken.hash(`${token}x`)).not.toBe(first);
  });
});

describe('RegistrationInvite.issue', () => {
  it('発行から 7 日後を期限にし、未使用で取り消されていない状態にする', async () => {
    const { issued } = await issue();

    expect(issued.aggregateState).toMatchObject({
      createdBy: adminId,
      createdAt: issuedAt,
      expiresAt: issuedAt + 7 * DAY,
      revokedAt: null,
      redemption: null,
    });
    expect(RegistrationInvite.statusOf(issued.aggregateState, issuedAt)).toBe('active');
  });

  it('イベントの状態とペイロードにトークンもハッシュも入れない', async () => {
    const token = InviteToken.generate();
    const tokenHash = await InviteToken.hash(token);

    const { issued } = await issue(token);

    const serialized = JSON.stringify(issued);
    expect(issued.eventName).toBe('registrationInvite.issued');
    expect(serialized).not.toContain(token);
    expect(serialized).not.toContain(tokenHash);
  });
});

describe('RegistrationInvite.statusOf', () => {
  const base = async () => (await issue()).issued.aggregateState;

  it('期限の直前までは有効で、期限の時刻から期限切れにする', async () => {
    const invite = await base();

    expect(RegistrationInvite.statusOf(invite, Instant.orThrow(invite.expiresAt - 1))).toBe('active');
    expect(RegistrationInvite.statusOf(invite, invite.expiresAt)).toBe('expired');
  });

  it('取り消し済みの招待は、期限内でも期限後でも revoked にする', async () => {
    const invite = { ...await base(), revokedAt: Instant.orThrow(issuedAt + 1) };

    expect(RegistrationInvite.statusOf(invite, issuedAt)).toBe('revoked');
    expect(RegistrationInvite.statusOf(invite, Instant.orThrow(issuedAt + 8 * DAY))).toBe('revoked');
  });

  it('使用済みの招待は、期限後でも取り消し後でも used にする', async () => {
    const invite = {
      ...await base(),
      revokedAt: Instant.orThrow(issuedAt + 1),
      redemption: { userId: memberId, redeemedAt: Instant.orThrow(issuedAt + 2) },
    };

    expect(RegistrationInvite.statusOf(invite, Instant.orThrow(issuedAt + 8 * DAY))).toBe('used');
  });
});

describe('RegistrationInvite.redeem', () => {
  const now = Instant.orThrow(issuedAt + 1_000);

  it('有効な招待を使うと、使ったユーザーと時刻を記録したイベントを返す', async () => {
    const { issued } = await issue();

    const redeemed = RegistrationInvite.redeem(now)(issued.aggregateState, memberId);

    expect(redeemed.ok).toBe(true);
    if (!redeemed.ok) return;
    expect(redeemed.val.eventName).toBe('registrationInvite.redeemed');
    expect(redeemed.val.eventPayload).toEqual({ id: issued.aggregateState.id, userId: memberId, redeemedAt: now });
    expect(RegistrationInvite.statusOf(redeemed.val.aggregateState, now)).toBe('used');
  });

  it('使用済み・期限切れ・取り消し済みの招待は InvalidInviteError にする', async () => {
    const { issued } = await issue();
    const invite = issued.aggregateState;
    const used = { ...invite, redemption: { userId: memberId, redeemedAt: now } };
    const revoked = { ...invite, revokedAt: now };

    const results = [
      RegistrationInvite.redeem(now)(used, memberId),
      RegistrationInvite.redeem(Instant.orThrow(invite.expiresAt))(invite, memberId),
      RegistrationInvite.redeem(now)(revoked, memberId),
    ];

    for (const result of results) {
      expect(result).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
    }
  });
});

describe('RegistrationInvite.revoke', () => {
  const now = Instant.orThrow(issuedAt + 1_000);

  it('未使用の招待を取り消すと、取り消し時刻を記録したイベントを返す', async () => {
    const { issued } = await issue();

    const revoked = RegistrationInvite.revoke(now)(issued.aggregateState);

    expect(revoked.ok).toBe(true);
    if (!revoked.ok) return;
    expect(revoked.val.eventName).toBe('registrationInvite.revoked');
    expect(revoked.val.eventPayload).toEqual({ id: issued.aggregateState.id, revokedAt: now });
    expect(RegistrationInvite.statusOf(revoked.val.aggregateState, now)).toBe('revoked');
  });

  it('使用済みの招待は InviteAlreadyUsedError にする', async () => {
    const { issued } = await issue();
    const used = { ...issued.aggregateState, redemption: { userId: memberId, redeemedAt: now } };

    expect(RegistrationInvite.revoke(now)(used)).toMatchObject({
      ok: false,
      err: { type: 'InviteAlreadyUsedError' },
    });
  });
});
