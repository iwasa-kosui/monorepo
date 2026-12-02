import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { nobleArgon2idDerive } from '../../../domain/password/argon2idDerive.ts';
import { Password } from '../../../domain/password/password.ts';
import { registerLocalAccount } from '../../../domain/user/registerLocalAccount.ts';
import { Username } from '../../../domain/user/username.ts';
import type { UserRole } from '../../../domain/user/userRole.ts';
import { createD1LocalAccountRegisteredStore } from '../user/localAccountRegisteredStore.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  return fixture;
};

const countRows = (fixture: ReturnType<typeof createSqliteD1Fixture>, table: string): number =>
  Number((fixture.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number | bigint }).n);

const ctx = {
  getActorUri: (username: string) => new URL(`https://iori.test/users/${username}`),
  getInboxUri: (username: string) => new URL(`https://iori.test/users/${username}/inbox`),
} as never;

const hashedPassword = await Password.hashPassword(nobleArgon2idDerive)(Password.orThrow('securepassword1234'));

const register = (username: string, role: UserRole) =>
  registerLocalAccount(Instant.orThrow(1_000))({ username: Username.orThrow(username), role, hashedPassword, ctx });

describe('createD1LocalAccountRegisteredStore', () => {
  it('user、パスワード、ローカルアクターを、それぞれのイベントとともに 1 回で保存する', async () => {
    const fixture = setup();
    const registered = register('owner', 'admin');

    const result = await createD1LocalAccountRegisteredStore(fixture.db).store(registered);

    expect(result.ok).toBe(true);
    const userId = registered.userCreated.aggregateState.id;
    expect(fixture.sqlite.prepare('SELECT userId, username, role FROM users').all()).toEqual([
      { userId, username: 'owner', role: 'admin' },
    ]);
    expect(fixture.sqlite.prepare('SELECT userId, algorithm, nonceHex, tagHex FROM user_passwords').all()).toEqual([
      {
        userId,
        algorithm: 'argon2id',
        nonceHex: hashedPassword.nonceHex,
        tagHex: hashedPassword.tagHex,
      },
    ]);
    expect(fixture.sqlite.prepare('SELECT uri, inboxUrl, type FROM actors').all()).toEqual([
      { uri: 'https://iori.test/users/owner', inboxUrl: 'https://iori.test/users/owner/inbox', type: 'local' },
    ]);
    expect(fixture.sqlite.prepare('SELECT userId FROM local_actors').all()).toEqual([{ userId }]);
    expect(
      fixture.sqlite.prepare('SELECT eventName FROM domain_events ORDER BY eventName').all(),
    ).toEqual([
      { eventName: 'actor.created' },
      { eventName: 'user.created' },
      { eventName: 'userPassword.set' },
    ]);
  });

  it('管理者がいても、member のアカウントは保存できる', async () => {
    const fixture = setup();
    const store = createD1LocalAccountRegisteredStore(fixture.db);
    await store.store(register('owner', 'admin'));

    const result = await store.store(register('alice', 'member'));

    expect(result.ok).toBe(true);
    expect(countRows(fixture, 'users')).toBe(2);
    expect(countRows(fixture, 'user_passwords')).toBe(2);
    expect(countRows(fixture, 'actors')).toBe(2);
  });

  it('管理者が既にいて admin を保存しようとすると RegistrationClosedError を返し、追加の行を残さない', async () => {
    const fixture = setup();
    const store = createD1LocalAccountRegisteredStore(fixture.db);
    await store.store(register('owner', 'admin'));

    const result = await store.store(register('second', 'admin'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.err.type).toBe('RegistrationClosedError');
    }
    expect(fixture.sqlite.prepare('SELECT username FROM users').all()).toEqual([{ username: 'owner' }]);
    expect(countRows(fixture, 'user_passwords')).toBe(1);
    expect(countRows(fixture, 'actors')).toBe(1);
    expect(countRows(fixture, 'local_actors')).toBe(1);
    expect(countRows(fixture, 'domain_events')).toBe(3);
  });

  it('ユーザー名が重複したときは UsernameAlreadyTakenError を返し、追加の行を残さない', async () => {
    const fixture = setup();
    const store = createD1LocalAccountRegisteredStore(fixture.db);
    await store.store(register('alice', 'member'));

    const result = await store.store(register('alice', 'member'));

    expect(result).toMatchObject({ ok: false, err: { type: 'UsernameAlreadyTakenError' } });

    expect(countRows(fixture, 'users')).toBe(1);
    expect(countRows(fixture, 'user_passwords')).toBe(1);
    expect(countRows(fixture, 'actors')).toBe(1);
    expect(countRows(fixture, 'domain_events')).toBe(3);
  });
});
