import { afterEach, describe, expect, it } from 'vitest';

import { ActorId } from '../../../domain/actor/actorId.ts';
import { Follow } from '../../../domain/follow/follow.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { createD1FollowRequestedAndAcceptedStore } from '../follow/followRequestedAndAcceptedStore.ts';
import { createMastodonSeed } from './mastodonSeed.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: ReturnType<typeof createSqliteD1Fixture>[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const kosui = seed.addLocalActor('kosui');
  const alice = seed.addRemoteActor('alice');
  const follow = { followerId: ActorId.orThrow(alice.actorId), followingId: ActorId.orThrow(kosui.actorId) };
  const write = () => {
    const now = Instant.now();
    return createD1FollowRequestedAndAcceptedStore(fixture.db).store(
      Follow.requestFollow(follow, now),
      Follow.acceptFollow(follow, Instant.addDuration(now, 1)),
    );
  };
  const events = () =>
    fixture.sqlite.prepare('SELECT eventName, occurredAt FROM domain_events ORDER BY occurredAt, eventId').all() as {
      eventName: string;
      occurredAt: number;
    }[];
  const eventNames = () => events().map((row) => row.eventName);
  const followRows = () => fixture.sqlite.prepare('SELECT followerId, followingId FROM follows').all();
  return { write, events, eventNames, followRows, follow };
};

describe('createD1FollowRequestedAndAcceptedStore', () => {
  it('follows の行を1つ足し、follow.followRequested、follow.followAccepted の順にイベントを記録する', async () => {
    const t = setup();

    await t.write();

    expect(t.followRows()).toEqual([t.follow]);
    expect(t.eventNames()).toEqual(['follow.followRequested', 'follow.followAccepted']);
    const [requested, accepted] = t.events();
    expect(accepted!.occurredAt).toBeGreaterThan(requested!.occurredAt);
  });

  it('同じ組を2回書いても例外にならず、行は1つのままで、イベントは書いた回数だけ記録する', async () => {
    const t = setup();

    await t.write();
    await t.write();

    expect(t.followRows()).toEqual([t.follow]);
    expect(t.eventNames().filter((name) => name === 'follow.followRequested')).toHaveLength(2);
    expect(t.eventNames().filter((name) => name === 'follow.followAccepted')).toHaveLength(2);
  });
});
