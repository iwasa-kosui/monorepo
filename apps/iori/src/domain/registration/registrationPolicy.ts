import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import { RegistrationMode } from './registrationMode.ts';

const zodType = z
  .object({
    mode: RegistrationMode.zodType,
    updatedAt: Instant.zodType,
  })
  .describe('RegistrationPolicy');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);
export type RegistrationPolicy = z.output<typeof zodType>;

export type RegistrationPolicyAggregateId = Readonly<{ policyId: 1 }>;
export type RegistrationPolicyAggregate = Agg.Aggregate<
  RegistrationPolicyAggregateId,
  'registrationPolicy',
  RegistrationPolicy
>;
const aggregateId: RegistrationPolicyAggregateId = { policyId: 1 };

type RegistrationPolicyEvent<
  TAggregateState extends Agg.InferState<RegistrationPolicyAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<RegistrationPolicyAggregate, TAggregateState, TEventName, TEventPayload>;
const RegistrationPolicyEvent = AggregateEvent.createFactory<RegistrationPolicyAggregate>('registrationPolicy');

export type RegistrationModeChanged = RegistrationPolicyEvent<
  RegistrationPolicy,
  'registrationPolicy.modeChanged',
  RegistrationPolicy
>;

const changeMode = (mode: RegistrationMode, now: Instant): RegistrationModeChanged => {
  const policy = schema.orThrow({ mode, updatedAt: now });
  return RegistrationPolicyEvent.create(aggregateId, policy, 'registrationPolicy.modeChanged', policy, now);
};

export type RegistrationModeChangedStore = Agg.Store<RegistrationModeChanged>;
export type RegistrationModeResolver = Agg.Resolver<void, RegistrationMode>;

export const RegistrationPolicy = {
  ...schema,
  changeMode,
} as const;
