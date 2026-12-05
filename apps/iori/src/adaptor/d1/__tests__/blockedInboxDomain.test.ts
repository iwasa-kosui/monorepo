import { afterEach, describe, expect, it } from 'vitest';

import { BlockedInboxDomain } from '../../../domain/blockedInboxDomain/blockedInboxDomain.ts';
import { BlockedInboxDomainName } from '../../../domain/blockedInboxDomain/blockedInboxDomainName.ts';
import { Instant } from '../../../domain/instant/instant.ts';
import { UserId } from '../../../domain/user/userId.ts';
import { createD1BlockedInboxDomainAddedStore } from '../blockedInboxDomain/blockedInboxDomainAddedStore.ts';
import { createD1BlockedInboxDomainRemovedStore } from '../blockedInboxDomain/blockedInboxDomainRemovedStore.ts';
import {
  createD1AllBlockedInboxDomainsResolver,
  createD1BlockedInboxDomainResolver,
} from '../blockedInboxDomain/blockedInboxDomainResolvers.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const adminId = UserId.generate();
  fixture.sqlite.prepare('INSERT INTO users(userId, username, role) VALUES (?, ?, ?)').run(adminId, 'owner', 'admin');
  const addedStore = createD1BlockedInboxDomainAddedStore(fixture.db);
  const add = (name: string, now = 1_000) => {
    const event = BlockedInboxDomain.add(
      { domain: BlockedInboxDomainName.orThrow(name), createdBy: adminId },
      Instant.orThrow(now),
    );
    return addedStore.store(event).then(() => event);
  };
  return {
    fixture,
    adminId,
    add,
    removedStore: createD1BlockedInboxDomainRemovedStore(fixture.db),
    resolver: createD1BlockedInboxDomainResolver(fixture.db),
    allResolver: createD1AllBlockedInboxDomainsResolver(fixture.db),
  };
};

describe('blocked_inbox_domains', () => {
  it('マイグレーションは行を入れず、一覧は空になる', async () => {
    const { fixture, allResolver } = setup();

    expect(fixture.sqlite.prepare('SELECT * FROM blocked_inbox_domains').all()).toEqual([]);
    expect(await allResolver.resolve()).toMatchObject({ ok: true, val: [] });
  });

  it('追加ストアは、行を保存して読み戻せ、同じ batch で domain_events に記録する', async () => {
    const { fixture, adminId, add, resolver } = setup();

    const event = await add('blocked.example', 5_000);

    expect(await resolver.resolve(event.aggregateState.domain)).toMatchObject({
      ok: true,
      val: { domain: 'blocked.example', createdBy: adminId, createdAt: 5_000 },
    });
    expect(
      fixture.sqlite.prepare('SELECT aggregateName, eventName, aggregateId FROM domain_events').all(),
    ).toEqual([
      {
        aggregateName: 'blockedInboxDomain',
        eventName: 'blockedInboxDomain.added',
        aggregateId: JSON.stringify('blocked.example'),
      },
    ]);
  });

  it('一覧は、ドメイン名の昇順に返す', async () => {
    const { add, allResolver } = setup();
    await add('zeta.example');
    await add('alpha.example');
    await add('media.alpha.example');

    const listed = await allResolver.resolve();

    expect(listed.ok && listed.val.map((blocked) => blocked.domain)).toEqual([
      'alpha.example',
      'media.alpha.example',
      'zeta.example',
    ]);
  });

  it('同じドメインをもう一度保存すると失敗し、イベントも残さない', async () => {
    const { fixture, add } = setup();
    await add('blocked.example');

    await expect(add('blocked.example', 2_000)).rejects.toThrow();

    expect(fixture.sqlite.prepare('SELECT COUNT(*) AS n FROM domain_events').get()).toEqual({ n: 1 });
  });

  it('削除ストアは、対象の行だけを消し、同じ batch で domain_events に記録する', async () => {
    const { fixture, add, removedStore, allResolver } = setup();
    const kept = await add('kept.example');
    const removed = await add('removed.example');

    await removedStore.store(BlockedInboxDomain.remove(removed.aggregateState, Instant.orThrow(2_000)));

    const listed = await allResolver.resolve();
    expect(listed.ok && listed.val.map((blocked) => blocked.domain)).toEqual([kept.aggregateState.domain]);
    expect(
      fixture.sqlite.prepare('SELECT eventName FROM domain_events ORDER BY occurredAt, eventName').all(),
    ).toEqual([
      { eventName: 'blockedInboxDomain.added' },
      { eventName: 'blockedInboxDomain.added' },
      { eventName: 'blockedInboxDomain.removed' },
    ]);
  });
});
