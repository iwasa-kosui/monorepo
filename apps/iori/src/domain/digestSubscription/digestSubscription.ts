import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { InstanceTimeZone } from '../instanceSettings/instanceSettings.ts';
import { Instant } from '../instant/instant.ts';
import { UserId } from '../user/userId.ts';

export const DEFAULT_DIGEST_DELIVERY_HOUR = 6;

const zodType = z
  .object({
    userId: UserId.zodType,
    enabled: z.boolean(),
    deliveryHour: z.number().int().min(0).max(23),
    timeZone: z.nullable(InstanceTimeZone.zodType),
    createdAt: Instant.zodType,
    updatedAt: Instant.zodType,
  })
  .describe('DigestSubscription');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);
export type DigestSubscription = z.output<typeof zodType>;

export type DigestSubscriptionAggregateId = Readonly<{
  userId: UserId;
}>;
export type DigestSubscriptionAggregate = Agg.Aggregate<
  DigestSubscriptionAggregateId,
  'digestSubscription',
  DigestSubscription
>;
const toAggregateId = (subscription: DigestSubscription): DigestSubscriptionAggregateId => ({
  userId: subscription.userId,
});

type DigestSubscriptionEvent<
  TAggregateState extends Agg.InferState<DigestSubscriptionAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<DigestSubscriptionAggregate, TAggregateState, TEventName, TEventPayload>;
const DigestSubscriptionEvent = AggregateEvent.createFactory<DigestSubscriptionAggregate>('digestSubscription');

export type DigestSubscriptionSaved = DigestSubscriptionEvent<
  DigestSubscription,
  'digestSubscription.saved',
  DigestSubscription
>;

const save = (
  input: Readonly<{ userId: UserId; enabled: boolean; deliveryHour?: number; timeZone?: string | null }>,
  previous: DigestSubscription | undefined,
  now: Instant,
): DigestSubscriptionSaved => {
  const subscription = schema.orThrow({
    userId: input.userId,
    enabled: input.enabled,
    deliveryHour: input.deliveryHour ?? previous?.deliveryHour ?? DEFAULT_DIGEST_DELIVERY_HOUR,
    timeZone: input.timeZone === undefined ? previous?.timeZone ?? null : input.timeZone,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  });
  return DigestSubscriptionEvent.create(
    toAggregateId(subscription),
    subscription,
    'digestSubscription.saved',
    subscription,
    now,
  );
};

const isDeliveryDue = (subscription: DigestSubscription, now: Instant, instanceTimeZone: string): boolean =>
  subscription.enabled
  && Instant.toHourInTimeZone(now, subscription.timeZone ?? instanceTimeZone) === subscription.deliveryHour;

export type DigestSubscriptionSavedStore = Agg.Store<DigestSubscriptionSaved>;
export type DigestSubscriptionResolverByUserId = Agg.Resolver<UserId, DigestSubscription | undefined>;
export type DigestSubscriptionsResolverByEnabled = Agg.Resolver<void, readonly DigestSubscription[]>;

export const DigestSubscription = {
  ...schema,
  save,
  isDeliveryDue,
  toAggregateId,
} as const;
