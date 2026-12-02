import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';

const migrationsDir = new URL('../../../../drizzle-d1/', import.meta.url);
const migrationFiles = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();
const targetIndex = migrationFiles.findIndex((name) => name.includes('digest_subscription_opt_in'));

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const migrate = (sqlite: DatabaseSync, files: readonly string[]) => {
  for (const file of files) sqlite.exec(readFileSync(new URL(file, migrationsDir), 'utf8'));
};

type Seed = Readonly<{
  users: ReadonlyArray<Readonly<{ userId: string; username: string; role: 'admin' | 'member' }>>;
  subscriptions: ReadonlyArray<Readonly<{ userId: string; enabled: 0 | 1; deliveryHour?: number }>>;
}>;

const migrateWith = (seed: Seed) => {
  if (targetIndex < 0) throw new Error('digest_subscription_opt_in の migration が見つからない');
  const sqlite = new DatabaseSync(':memory:');
  databases.push(sqlite);
  migrate(sqlite, migrationFiles.slice(0, targetIndex));
  for (const user of seed.users) {
    sqlite.prepare('INSERT INTO users(userId,username,role) VALUES (?,?,?)').run(user.userId, user.username, user.role);
  }
  for (const subscription of seed.subscriptions) {
    sqlite.prepare(
      'INSERT INTO digest_subscriptions(userId,enabled,deliveryHour,createdAt,updatedAt) VALUES (?,?,?,?,?)',
    ).run(subscription.userId, subscription.enabled, subscription.deliveryHour ?? 6, 1_000, 2_000);
  }
  const before = Date.now();
  migrate(sqlite, [migrationFiles[targetIndex]!]);
  const after = Date.now();
  const rows = () =>
    sqlite.prepare(
      'SELECT userId, enabled, deliveryHour, timeZone, createdAt, updatedAt FROM digest_subscriptions ORDER BY userId',
    ).all() as Array<
      {
        userId: string;
        enabled: number;
        deliveryHour: number;
        timeZone: string | null;
        createdAt: number;
        updatedAt: number;
      }
    >;
  return { rows, before, after };
};

const admin = { userId: 'admin', username: 'owner', role: 'admin' } as const;
const member = { userId: 'member', username: 'alice', role: 'member' } as const;
const bot = { userId: 'bot', username: 'agent', role: 'member' } as const;

describe('digest_subscription_opt_in migration', () => {
  it('管理者に購読の行が無いとき、enabled、6 時、タイムゾーンなしの行を作る', () => {
    const { rows, before, after } = migrateWith({ users: [admin, member], subscriptions: [] });

    const [row, ...rest] = rows();
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ userId: 'admin', enabled: 1, deliveryHour: 6, timeZone: null });
    expect(row!.createdAt).toBeGreaterThanOrEqual(before - 1);
    expect(row!.createdAt).toBeLessThanOrEqual(after + 1);
    expect(row!.updatedAt).toBe(row!.createdAt);
  });

  it('管理者の既存の行は、enabled が 0 でも 1 でも、配信の時刻と更新日時を含めて変えない', () => {
    const disabled = migrateWith({
      users: [admin],
      subscriptions: [{ userId: 'admin', enabled: 0, deliveryHour: 9 }],
    });
    const enabled = migrateWith({
      users: [admin],
      subscriptions: [{ userId: 'admin', enabled: 1, deliveryHour: 9 }],
    });

    expect(disabled.rows()).toEqual([
      { userId: 'admin', enabled: 0, deliveryHour: 9, timeZone: null, createdAt: 1_000, updatedAt: 2_000 },
    ]);
    expect(enabled.rows()).toEqual([
      { userId: 'admin', enabled: 1, deliveryHour: 9, timeZone: null, createdAt: 1_000, updatedAt: 2_000 },
    ]);
  });

  it('管理者以外の購読の行を enabled = 0 にして updatedAt を現在時刻にし、行の無い人の行は作らない', () => {
    const { rows, before, after } = migrateWith({
      users: [admin, member, { userId: 'other', username: 'bob', role: 'member' }],
      subscriptions: [{ userId: 'member', enabled: 1, deliveryHour: 8 }],
    });

    const memberRow = rows().find((row) => row.userId === 'member');
    expect(memberRow).toMatchObject({ enabled: 0, deliveryHour: 8, createdAt: 1_000 });
    expect(memberRow!.updatedAt).toBeGreaterThanOrEqual(before - 1);
    expect(memberRow!.updatedAt).toBeLessThanOrEqual(after + 1);
    expect(rows().map((row) => row.userId)).toEqual(['admin', 'member']);
  });

  it('bot の購読の行も enabled = 0 にする', () => {
    const { rows } = migrateWith({
      users: [admin, bot],
      subscriptions: [{ userId: 'bot', enabled: 1 }],
    });

    expect(rows().map((row) => [row.userId, row.enabled])).toEqual([['admin', 1], ['bot', 0]]);
  });

  it('管理者がいないときは、行を作らず、すべての購読を enabled = 0 にする', () => {
    const { rows } = migrateWith({
      users: [member],
      subscriptions: [{ userId: 'member', enabled: 1 }],
    });

    expect(rows().map((row) => [row.userId, row.enabled])).toEqual([['member', 0]]);
  });
});
