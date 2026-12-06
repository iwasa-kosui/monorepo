import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import { UserId } from '../user/userId.ts';
import { BlockedInboxDomainName } from './blockedInboxDomainName.ts';

const zodType = z
  .object({
    domain: BlockedInboxDomainName.zodType,
    createdBy: UserId.zodType,
    createdAt: Instant.zodType,
  })
  .describe('BlockedInboxDomain');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);

export type BlockedInboxDomain = z.output<typeof zodType>;

export type BlockedInboxDomainAggregate = Agg.Aggregate<
  BlockedInboxDomainName,
  'blockedInboxDomain',
  BlockedInboxDomain
>;

type BlockedInboxDomainEvent<
  TAggregateState extends Agg.InferState<BlockedInboxDomainAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<BlockedInboxDomainAggregate, TAggregateState, TEventName, TEventPayload>;
const BlockedInboxDomainEvent = AggregateEvent.createFactory<BlockedInboxDomainAggregate>('blockedInboxDomain');

export type BlockedInboxDomainAdded = BlockedInboxDomainEvent<
  BlockedInboxDomain,
  'blockedInboxDomain.added',
  BlockedInboxDomain
>;
export type BlockedInboxDomainRemoved = BlockedInboxDomainEvent<
  undefined,
  'blockedInboxDomain.removed',
  { domain: BlockedInboxDomainName }
>;

export type BlockedInboxDomainAlreadyAddedError = Readonly<{
  type: 'BlockedInboxDomainAlreadyAddedError';
  message: string;
  detail: { domain: BlockedInboxDomainName };
}>;

export const BlockedInboxDomainAlreadyAddedError = {
  create: (domain: BlockedInboxDomainName): BlockedInboxDomainAlreadyAddedError => ({
    type: 'BlockedInboxDomainAlreadyAddedError',
    message: `The domain "${domain}" is already in the blocked inbox domains.`,
    detail: { domain },
  }),
} as const;

export type BlockedInboxDomainNotFoundError = Readonly<{
  type: 'BlockedInboxDomainNotFoundError';
  message: string;
  detail: { domain: BlockedInboxDomainName };
}>;

export const BlockedInboxDomainNotFoundError = {
  create: (domain: BlockedInboxDomainName): BlockedInboxDomainNotFoundError => ({
    type: 'BlockedInboxDomainNotFoundError',
    message: `The domain "${domain}" is not in the blocked inbox domains.`,
    detail: { domain },
  }),
} as const;

const add = (
  input: Readonly<{ domain: BlockedInboxDomainName; createdBy: UserId }>,
  now: Instant,
): BlockedInboxDomainAdded => {
  const blocked = schema.orThrow({ domain: input.domain, createdBy: input.createdBy, createdAt: now });
  return BlockedInboxDomainEvent.create(blocked.domain, blocked, 'blockedInboxDomain.added', blocked, now);
};

const remove = (blocked: BlockedInboxDomain, now: Instant): BlockedInboxDomainRemoved =>
  BlockedInboxDomainEvent.create(
    blocked.domain,
    undefined,
    'blockedInboxDomain.removed',
    { domain: blocked.domain },
    now,
  );

export type BlockedInboxDomainAddedStore = Agg.Store<BlockedInboxDomainAdded>;
export type BlockedInboxDomainRemovedStore = Agg.Store<BlockedInboxDomainRemoved>;
export type BlockedInboxDomainResolver = Agg.Resolver<BlockedInboxDomainName, BlockedInboxDomain | undefined>;
export type AllBlockedInboxDomainsResolver = Agg.Resolver<void, ReadonlyArray<BlockedInboxDomain>>;

export const BlockedInboxDomain = {
  ...schema,
  add,
  remove,
} as const;
