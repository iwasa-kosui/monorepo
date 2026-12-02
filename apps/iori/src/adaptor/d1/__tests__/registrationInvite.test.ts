import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { nobleArgon2idDerive } from '../../../domain/password/argon2idDerive.ts';
import { Password } from '../../../domain/password/password.ts';
import type { InviteId } from '../../../domain/registration/inviteId.ts';
import { InviteToken } from '../../../domain/registration/inviteToken.ts';
import { RegistrationInvite } from '../../../domain/registration/registrationInvite.ts';
import { registerLocalAccount } from '../../../domain/user/registerLocalAccount.ts';
import { Username } from '../../../domain/user/username.ts';
import type { UserRole } from '../../../domain/user/userRole.ts';
import { createD1InvitedLocalAccountRegisteredStore } from '../registration/invitedLocalAccountRegisteredStore.ts';
import { createD1RegistrationInviteIssuedStore } from '../registration/registrationInviteIssuedStore.ts';
import {
  createD1RegistrationInviteResolver,
  createD1RegistrationInviteResolverByTokenHash,
  createD1RegistrationInvitesResolver,
} from '../registration/registrationInviteResolvers.ts';
import { createD1RegistrationInviteRevokedStore } from '../registration/registrationInviteRevokedStore.ts';
import { createD1LocalAccountRegisteredStore } from '../user/localAccountRegisteredStore.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const ctx = {
  getActorUri: (username: string) => new URL(`https://iori.test/users/${username}`),
  getInboxUri: (username: string) => new URL(`https://iori.test/users/${username}/inbox`),
} as never;

const hashedPassword = await Password.hashPassword(nobleArgon2idDerive)(Password.orThrow('securepassword1234'));

const register = (username: string, role: UserRole) =>
  registerLocalAccount(Instant.orThrow(1_000))({ username: Username.orThrow(username), role, hashedPassword, ctx });

const countRows = (fixture: ReturnType<typeof createSqliteD1Fixture>, table: string): number =>
  Number((fixture.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number | bigint }).n);

const setup = async () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const { db } = fixture;
  const admin = register('owner', 'admin');
  await createD1LocalAccountRegisteredStore(db).store(admin);
  const adminId = admin.userCreated.aggregateState.id;
  const issuedStore = createD1RegistrationInviteIssuedStore(db);
  const issue = async (now = 10_000) => {
    const token = InviteToken.generate();
    const tokenHash = await InviteToken.hash(token);
    const issuance = RegistrationInvite.issue(Instant.orThrow(now))({ createdBy: adminId, tokenHash });
    await issuedStore.store(issuance);
    return { token, tokenHash, issued: issuance.issued, id: issuance.issued.aggregateState.id };
  };
  const redeem = (invite: RegistrationInvite, username: string, now = 20_000) => {
    const registered = register(username, 'member');
    const redeemed = RegistrationInvite.redeem(Instant.orThrow(now))(invite, registered.userCreated.aggregateState.id);
    if (!redeemed.ok) throw new Error(redeemed.err.message);
    return { registered, redeemed: redeemed.val };
  };
  return {
    fixture,
    adminId,
    issue,
    redeem,
    invitedStore: createD1InvitedLocalAccountRegisteredStore(db),
    revokedStore: createD1RegistrationInviteRevokedStore(db),
    resolver: createD1RegistrationInviteResolver(db),
    resolverByTokenHash: createD1RegistrationInviteResolverByTokenHash(db),
    listResolver: createD1RegistrationInvitesResolver(db),
  };
};

describe('招待の発行', () => {
  it('DB にはトークンのハッシュだけを保存し、トークン自体はどの表にも入れない', async () => {
    const { fixture, issue } = await setup();

    const { token, tokenHash, id } = await issue();

    expect(
      fixture.sqlite.prepare('SELECT id, tokenHash, revokedAt FROM registration_invites').all(),
    ).toEqual([{ id, tokenHash, revokedAt: null }]);
    const dump = JSON.stringify([
      fixture.sqlite.prepare('SELECT * FROM registration_invites').all(),
      fixture.sqlite.prepare('SELECT * FROM domain_events').all(),
    ]);
    expect(dump).not.toContain(token);
  });

  it('招待の行と同じ batch で registrationInvite.issued を記録し、イベントにハッシュを入れない', async () => {
    const { fixture, issue } = await setup();

    const { tokenHash, id } = await issue();

    const events = fixture.sqlite.prepare(
      `SELECT aggregateId, aggregateState, eventPayload FROM domain_events WHERE eventName = 'registrationInvite.issued'`,
    ).all() as Array<{ aggregateId: string; aggregateState: string; eventPayload: string }>;
    expect(events).toHaveLength(1);
    expect(JSON.parse(events[0]!.aggregateId)).toBe(id);
    expect(events[0]!.aggregateState).not.toContain(tokenHash);
    expect(events[0]!.eventPayload).not.toContain(tokenHash);
  });

  it('トークンのハッシュが重複する招待は保存できず、イベントも残らない', async () => {
    const { fixture, adminId, issue } = await setup();
    const { tokenHash } = await issue();
    const eventsBefore = countRows(fixture, 'domain_events');

    const duplicate = RegistrationInvite.issue(Instant.orThrow(11_000))({ createdBy: adminId, tokenHash });

    await expect(createD1RegistrationInviteIssuedStore(fixture.db).store(duplicate)).rejects.toThrow(
      'UNIQUE constraint failed: registration_invites.tokenHash',
    );
    expect(countRows(fixture, 'registration_invites')).toBe(1);
    expect(countRows(fixture, 'domain_events')).toBe(eventsBefore);
  });
});

describe('招待の取得', () => {
  it('ハッシュと id のどちらでも同じ招待を引き、知らないハッシュは undefined にする', async () => {
    const { issue, resolver, resolverByTokenHash } = await setup();
    const { tokenHash, id, issued } = await issue();

    const byHash = (await resolverByTokenHash.resolve(tokenHash)).val;
    const byId = (await resolver.resolve(id)).val;
    const unknown = (await resolverByTokenHash.resolve(await InviteToken.hash('unknown'))).val;

    expect(byHash).toEqual(issued.aggregateState);
    expect(byId).toEqual(issued.aggregateState);
    expect(unknown).toBeUndefined();
  });
});

describe('招待の取り消し', () => {
  it('revokedAt を入れ、registrationInvite.revoked を記録する', async () => {
    const { fixture, issue, revokedStore, resolver } = await setup();
    const { id, issued } = await issue();
    const revoked = RegistrationInvite.revoke(Instant.orThrow(15_000))(issued.aggregateState);
    if (!revoked.ok) throw new Error(revoked.err.message);

    await revokedStore.store(revoked.val);

    expect((await resolver.resolve(id)).val).toMatchObject({ revokedAt: 15_000 });
    expect(
      fixture.sqlite.prepare(`SELECT eventName FROM domain_events WHERE eventName = 'registrationInvite.revoked'`)
        .all(),
    ).toHaveLength(1);
  });
});

describe('招待つきの登録', () => {
  it('ユーザー、パスワード、ローカルアクター、招待の使用を 1 回の保存で残す', async () => {
    const { fixture, issue, redeem, invitedStore, resolver } = await setup();
    const { id, issued } = await issue();
    const { registered, redeemed } = redeem(issued.aggregateState, 'alice');

    const result = await invitedStore.store({ registered, redeemed });

    expect(result.ok).toBe(true);
    const userId = registered.userCreated.aggregateState.id;
    expect(fixture.sqlite.prepare('SELECT username, role FROM users WHERE userId = ?').get(userId)).toEqual({
      username: 'alice',
      role: 'member',
    });
    expect(fixture.sqlite.prepare('SELECT inviteId, userId, redeemedAt FROM registration_invite_redemptions').all())
      .toEqual([{ inviteId: id, userId, redeemedAt: 20_000 }]);
    expect(
      fixture.sqlite.prepare(`SELECT eventName FROM domain_events WHERE eventName = 'registrationInvite.redeemed'`)
        .all(),
    ).toHaveLength(1);
    expect((await resolver.resolve(id)).val?.redemption).toEqual({ userId, redeemedAt: 20_000 });
  });

  it('同じ招待で 2 回登録すると、2 回目は InvalidInviteError を返し、ユーザーも使用の記録も増えない', async () => {
    const { fixture, issue, redeem, invitedStore } = await setup();
    const { issued } = await issue();
    await invitedStore.store(redeem(issued.aggregateState, 'alice'));
    const before = {
      users: countRows(fixture, 'users'),
      passwords: countRows(fixture, 'user_passwords'),
      actors: countRows(fixture, 'actors'),
      localActors: countRows(fixture, 'local_actors'),
      events: countRows(fixture, 'domain_events'),
    };

    const second = await invitedStore.store(redeem(issued.aggregateState, 'bob'));

    expect(second).toMatchObject({ ok: false, err: { type: 'InvalidInviteError' } });
    expect({
      users: countRows(fixture, 'users'),
      passwords: countRows(fixture, 'user_passwords'),
      actors: countRows(fixture, 'actors'),
      localActors: countRows(fixture, 'local_actors'),
      events: countRows(fixture, 'domain_events'),
    }).toEqual(before);
    expect(fixture.sqlite.prepare(`SELECT userId FROM users WHERE username = 'bob'`).get()).toBeUndefined();
    expect(countRows(fixture, 'registration_invite_redemptions')).toBe(1);
  });

  it('ユーザー名が重複すると UsernameAlreadyTakenError を返し、使用の記録も残さない', async () => {
    const { fixture, issue, redeem, invitedStore } = await setup();
    const { issued } = await issue();

    const result = await invitedStore.store(redeem(issued.aggregateState, 'owner'));

    expect(result).toMatchObject({ ok: false, err: { type: 'UsernameAlreadyTakenError' } });

    expect(countRows(fixture, 'registration_invite_redemptions')).toBe(0);
    expect(countRows(fixture, 'users')).toBe(1);
  });
});

describe('招待の一覧', () => {
  it('新しい順に並べ、使った人のユーザー名を付け、件数を limit で絞る', async () => {
    const { issue, redeem, invitedStore, listResolver } = await setup();
    const oldest = await issue(10_000);
    const middle = await issue(20_000);
    const newest = await issue(30_000);
    await invitedStore.store(redeem(middle.issued.aggregateState, 'alice'));

    const all = (await listResolver.resolve({ limit: 100 })).val;
    const limited = (await listResolver.resolve({ limit: 2 })).val;

    expect(all.map((item) => item.invite.id)).toEqual([newest.id, middle.id, oldest.id] as InviteId[]);
    expect(all.map((item) => item.redeemedByUsername)).toEqual([undefined, 'alice', undefined]);
    expect(limited.map((item) => item.invite.id)).toEqual([newest.id, middle.id]);
  });
});
