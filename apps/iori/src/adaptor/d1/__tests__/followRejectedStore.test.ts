import { afterEach, describe, expect, it } from 'vitest';

import { ActorId } from '../../../domain/actor/actorId.ts';
import { Follow } from '../../../domain/follow/follow.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { createD1FollowRejectedStore } from '../follow/followRejectedStore.ts';
import { createMastodonSeed } from './mastodonSeed.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: ReturnType<typeof createSqliteD1Fixture>[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  return { ...fixture, seed: createMastodonSeed(fixture) };
};

const countRows = (t: ReturnType<typeof setup>, table: string) =>
  Number((t.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number | bigint }).n);

const selectEventNames = (t: ReturnType<typeof setup>) =>
  (t.sqlite.prepare('SELECT eventName FROM domain_events').all() as { eventName: string }[]).map((row) =>
    row.eventName
  );

describe('createD1FollowRejectedStore', () => {
  it('拒否されたフォローの行だけを消し、follow.followRejected のイベントを1行記録する', async () => {
    const t = setup();
    const kosui = t.seed.addLocalActor('kosui');
    const alice = t.seed.addRemoteActor('alice');
    const bob = t.seed.addRemoteActor('bob');
    t.seed.addFollow(kosui.actorId, alice.actorId);
    t.seed.addFollow(kosui.actorId, bob.actorId);
    const follow = { followerId: ActorId.orThrow(kosui.actorId), followingId: ActorId.orThrow(alice.actorId) };

    await createD1FollowRejectedStore(t.db).store(Follow.rejectFollow(follow, Instant.now()));

    expect(t.sqlite.prepare('SELECT followingId FROM follows').all()).toEqual([{ followingId: bob.actorId }]);
    expect(countRows(t, 'domain_events')).toBe(1);
    expect(selectEventNames(t)).toEqual(['follow.followRejected']);
  });

  it('複数の拒否を1回で書くと、すべてのフォローを消し、すべてのイベントを記録する', async () => {
    const t = setup();
    const kosui = t.seed.addLocalActor('kosui');
    const alice = t.seed.addRemoteActor('alice');
    const bob = t.seed.addRemoteActor('bob');
    t.seed.addFollow(kosui.actorId, alice.actorId);
    t.seed.addFollow(kosui.actorId, bob.actorId);
    const now = Instant.now();
    const rejectedByAlice = Follow.rejectFollow(
      { followerId: ActorId.orThrow(kosui.actorId), followingId: ActorId.orThrow(alice.actorId) },
      now,
    );
    const rejectedByBob = Follow.rejectFollow(
      { followerId: ActorId.orThrow(kosui.actorId), followingId: ActorId.orThrow(bob.actorId) },
      now,
    );

    await createD1FollowRejectedStore(t.db).store(rejectedByAlice, rejectedByBob);

    expect(t.sqlite.prepare('SELECT followingId FROM follows').all()).toEqual([]);
    expect(selectEventNames(t)).toEqual(['follow.followRejected', 'follow.followRejected']);
  });
});
