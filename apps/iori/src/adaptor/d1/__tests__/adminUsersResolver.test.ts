import { afterEach, describe, expect, it } from 'vitest';

import { createD1AdminExistsResolver, createD1AdminUsersResolver } from '../user/adminUsersResolver.ts';
import { createMastodonSeed } from './mastodonSeed.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  return { fixture, seed: createMastodonSeed(fixture) };
};

describe('管理者の resolver', () => {
  it('管理者がいなければ、一覧は空で、存在しないと答える', async () => {
    const { fixture, seed } = setup();
    seed.addLocalActor('alice');

    expect((await createD1AdminUsersResolver(fixture.db).resolve()).val).toEqual([]);
    expect((await createD1AdminExistsResolver(fixture.db).resolve()).val).toBe(false);
  });

  it('管理者だけを返し、存在すると答える', async () => {
    const { fixture, seed } = setup();
    seed.addLocalActor('member');
    seed.addLocalActor('owner', '00000000-0000-4000-8000-0000000000aa', 'admin');
    seed.addLocalActor('another-member');

    const admins = (await createD1AdminUsersResolver(fixture.db).resolve()).val;

    expect(admins.map((user) => [user.username, user.role])).toEqual([['owner', 'admin']]);
    expect((await createD1AdminExistsResolver(fixture.db).resolve()).val).toBe(true);
  });
});
