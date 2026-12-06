import { RA } from '@iwasa-kosui/result';
import { describe, expect, it } from 'vitest';

import {
  BlockedInboxDomain,
  type BlockedInboxDomainAdded,
  type BlockedInboxDomainRemoved,
} from '../../domain/blockedInboxDomain/blockedInboxDomain.ts';
import { BlockedInboxDomainName } from '../../domain/blockedInboxDomain/blockedInboxDomainName.ts';
import { Instant } from '../../domain/instant/instant.ts';
import type { UserId } from '../../domain/user/userId.ts';
import { AddBlockedInboxDomainUseCase } from '../addBlockedInboxDomain.ts';
import { ListBlockedInboxDomainsUseCase } from '../listBlockedInboxDomains.ts';
import { RemoveBlockedInboxDomainUseCase } from '../removeBlockedInboxDomain.ts';

const adminUserId = crypto.randomUUID() as UserId;
const memberUserId = crypto.randomUUID() as UserId;
const isInstanceAdmin = async (userId: UserId | undefined) => userId === adminUserId;
const domain = BlockedInboxDomainName.orThrow('blocked.example');

const setup = (initial: readonly BlockedInboxDomainName[] = []) => {
  const rows = new Map<string, BlockedInboxDomain>(
    initial.map((name) => [
      name,
      BlockedInboxDomain.add({ domain: name, createdBy: adminUserId }, Instant.orThrow(1_000)).aggregateState,
    ]),
  );
  const events: Array<BlockedInboxDomainAdded | BlockedInboxDomainRemoved> = [];
  const blockedInboxDomainResolver = { resolve: async (name: BlockedInboxDomainName) => RA.ok(rows.get(name)) };
  const allBlockedInboxDomainsResolver = { resolve: async () => RA.ok([...rows.values()]) };
  const blockedInboxDomainAddedStore = {
    store: async (...stored: readonly BlockedInboxDomainAdded[]) => {
      for (const event of stored) {
        rows.set(event.aggregateState.domain, event.aggregateState);
        events.push(event);
      }
      return RA.ok(undefined);
    },
  };
  const blockedInboxDomainRemovedStore = {
    store: async (...stored: readonly BlockedInboxDomainRemoved[]) => {
      for (const event of stored) {
        rows.delete(event.eventPayload.domain);
        events.push(event);
      }
      return RA.ok(undefined);
    },
  };
  return {
    rows,
    events,
    add: AddBlockedInboxDomainUseCase.create({
      isInstanceAdmin,
      blockedInboxDomainResolver,
      blockedInboxDomainAddedStore,
    }),
    remove: RemoveBlockedInboxDomainUseCase.create({
      isInstanceAdmin,
      blockedInboxDomainResolver,
      blockedInboxDomainRemovedStore,
    }),
    list: ListBlockedInboxDomainsUseCase.create({ isInstanceAdmin, allBlockedInboxDomainsResolver }),
  };
};

describe('AddBlockedInboxDomainUseCase', () => {
  it('管理者が実行すると、追加者を記録して保存し、追加したドメインを返す', async () => {
    const t = setup();

    const result = await t.add.run({ actorUserId: adminUserId, domain });

    expect(result).toMatchObject({ ok: true, val: { domain, createdBy: adminUserId } });
    expect([...t.rows.keys()]).toEqual([domain]);
    expect(t.events.map((event) => event.eventName)).toEqual(['blockedInboxDomain.added']);
  });

  it('管理者でないユーザーが実行すると、NotInstanceAdminError を返して保存しない', async () => {
    const t = setup();

    const result = await t.add.run({ actorUserId: memberUserId, domain });

    expect(result).toMatchObject({ ok: false, err: { type: 'NotInstanceAdminError' } });
    expect(t.rows.size).toBe(0);
    expect(t.events).toEqual([]);
  });

  it('すでに追加済みのドメインは、BlockedInboxDomainAlreadyAddedError を返してイベントを増やさない', async () => {
    const t = setup([domain]);

    const result = await t.add.run({ actorUserId: adminUserId, domain });

    expect(result).toMatchObject({ ok: false, err: { type: 'BlockedInboxDomainAlreadyAddedError' } });
    expect(t.events).toEqual([]);
  });
});

describe('RemoveBlockedInboxDomainUseCase', () => {
  it('管理者が実行すると、ドメインを削除し、削除イベントを保存する', async () => {
    const t = setup([domain]);

    const result = await t.remove.run({ actorUserId: adminUserId, domain });

    expect(result.ok).toBe(true);
    expect(t.rows.size).toBe(0);
    expect(t.events.map((event) => event.eventName)).toEqual(['blockedInboxDomain.removed']);
  });

  it('管理者でないユーザーが実行すると、NotInstanceAdminError を返して削除しない', async () => {
    const t = setup([domain]);

    const result = await t.remove.run({ actorUserId: memberUserId, domain });

    expect(result).toMatchObject({ ok: false, err: { type: 'NotInstanceAdminError' } });
    expect(t.rows.size).toBe(1);
  });

  it('追加されていないドメインは、BlockedInboxDomainNotFoundError を返してイベントを作らない', async () => {
    const t = setup();

    const result = await t.remove.run({ actorUserId: adminUserId, domain });

    expect(result).toMatchObject({ ok: false, err: { type: 'BlockedInboxDomainNotFoundError' } });
    expect(t.events).toEqual([]);
  });
});

describe('ListBlockedInboxDomainsUseCase', () => {
  it('管理者が実行すると、追加済みのドメインを返す', async () => {
    const t = setup([domain]);

    const result = await t.list.run({ actorUserId: adminUserId });

    expect(result).toMatchObject({ ok: true, val: [{ domain }] });
  });

  it('管理者でないユーザーが実行すると、NotInstanceAdminError を返す', async () => {
    const t = setup([domain]);

    const result = await t.list.run({ actorUserId: memberUserId });

    expect(result).toMatchObject({ ok: false, err: { type: 'NotInstanceAdminError' } });
  });
});
