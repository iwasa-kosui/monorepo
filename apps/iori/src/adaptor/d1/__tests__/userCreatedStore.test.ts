import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { User } from '../../../domain/user/user.ts';
import { Username } from '../../../domain/user/username.ts';
import { createD1UserCreatedStore } from '../user/userCreatedStore.ts';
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

const insertUser = (fixture: ReturnType<typeof createSqliteD1Fixture>, username: string, role: string) =>
  fixture.sqlite.prepare('INSERT INTO users(userId,username,role) VALUES (?,?,?)').run(
    crypto.randomUUID(),
    username,
    role,
  );

const countRows = (fixture: ReturnType<typeof createSqliteD1Fixture>, table: string): number =>
  Number((fixture.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number | bigint }).n);

const createUser = (username: string, role: 'admin' | 'member') =>
  User.createUser(Instant.orThrow(1_000))({ username: Username.orThrow(username), role });

describe('users の管理者の一意制約', () => {
  it('管理者がいるとき、role が admin の行を追加できない', () => {
    const fixture = setup();
    insertUser(fixture, 'owner', 'admin');

    expect(() => insertUser(fixture, 'second', 'admin')).toThrow('UNIQUE constraint failed: users.role');
  });

  it('管理者がいても、role が member の行は何人でも追加できる', () => {
    const fixture = setup();
    insertUser(fixture, 'owner', 'admin');

    insertUser(fixture, 'alice', 'member');
    insertUser(fixture, 'bob', 'member');

    expect(countRows(fixture, 'users')).toBe(3);
  });
});

describe('createD1UserCreatedStore', () => {
  it('管理者がいないとき、admin のユーザーを users と domain_events に保存する', async () => {
    const fixture = setup();

    const result = await createD1UserCreatedStore(fixture.db).store(createUser('owner', 'admin'));

    expect(result.ok).toBe(true);
    expect(countRows(fixture, 'users')).toBe(1);
    expect(countRows(fixture, 'domain_events')).toBe(1);
  });

  it('2人目の管理者の保存は RegistrationClosedError で失敗し、domain_events にも行を残さない', async () => {
    const fixture = setup();
    const store = createD1UserCreatedStore(fixture.db);
    await store.store(createUser('owner', 'admin'));

    const result = await store.store(createUser('second', 'admin'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.err.type).toBe('RegistrationClosedError');
    }
    expect(countRows(fixture, 'users')).toBe(1);
    expect(countRows(fixture, 'domain_events')).toBe(1);
  });

  it('ユーザー名が重複したときは RegistrationClosedError に変換せず、そのまま投げる', async () => {
    const fixture = setup();
    const store = createD1UserCreatedStore(fixture.db);
    await store.store(createUser('alice', 'member'));

    await expect(store.store(createUser('alice', 'member'))).rejects.toThrow(
      'UNIQUE constraint failed: users.username',
    );
  });
});
