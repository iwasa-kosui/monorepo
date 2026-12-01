import { type RA, Result } from '@iwasa-kosui/result';
import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import type { LocalAccountRegistered } from '../user/registerLocalAccount.ts';
import type { RegistrationClosedError, UsernameAlreadyTakenError } from '../user/user.ts';
import { UserId } from '../user/userId.ts';
import type { Username } from '../user/username.ts';
import { InviteId } from './inviteId.ts';
import type { InviteTokenHash } from './inviteToken.ts';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const zodType = z
  .object({
    id: InviteId.zodType,
    createdBy: UserId.zodType,
    createdAt: Instant.zodType,
    expiresAt: Instant.zodType,
    revokedAt: z.nullable(Instant.zodType),
    redemption: z.nullable(z.object({ userId: UserId.zodType, redeemedAt: Instant.zodType })),
  })
  .describe('RegistrationInvite');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);

export type RegistrationInvite = z.output<typeof zodType>;
export type RegistrationInviteStatus = 'active' | 'used' | 'expired' | 'revoked';

export type RegistrationInviteAggregate = Agg.Aggregate<InviteId, 'registrationInvite', RegistrationInvite>;

type RegistrationInviteEvent<
  TAggregateState extends Agg.InferState<RegistrationInviteAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<RegistrationInviteAggregate, TAggregateState, TEventName, TEventPayload>;
const RegistrationInviteEvent = AggregateEvent.createFactory<RegistrationInviteAggregate>('registrationInvite');

export type RegistrationInviteIssued = RegistrationInviteEvent<
  RegistrationInvite,
  'registrationInvite.issued',
  Pick<RegistrationInvite, 'id' | 'createdBy' | 'createdAt' | 'expiresAt'>
>;
export type RegistrationInviteRevoked = RegistrationInviteEvent<
  RegistrationInvite,
  'registrationInvite.revoked',
  { id: InviteId; revokedAt: Instant }
>;
export type RegistrationInviteRedeemed = RegistrationInviteEvent<
  RegistrationInvite,
  'registrationInvite.redeemed',
  { id: InviteId; userId: UserId; redeemedAt: Instant }
>;

export type RegistrationInviteIssuance = Readonly<{
  issued: RegistrationInviteIssued;
  tokenHash: InviteTokenHash;
}>;

export type InvalidInviteError = Readonly<{
  type: 'InvalidInviteError';
  message: string;
}>;

export const InvalidInviteError = {
  create: (): InvalidInviteError => ({
    type: 'InvalidInviteError',
    message: 'The invite does not exist, has expired, has been revoked, or has already been used.',
  }),
} as const;

export type InviteNotFoundError = Readonly<{
  type: 'InviteNotFoundError';
  message: string;
  detail: { inviteId: InviteId };
}>;

export const InviteNotFoundError = {
  create: (inviteId: InviteId): InviteNotFoundError => ({
    type: 'InviteNotFoundError',
    message: `The invite "${inviteId}" was not found.`,
    detail: { inviteId },
  }),
} as const;

export type InviteAlreadyUsedError = Readonly<{
  type: 'InviteAlreadyUsedError';
  message: string;
  detail: { inviteId: InviteId };
}>;

export const InviteAlreadyUsedError = {
  create: (inviteId: InviteId): InviteAlreadyUsedError => ({
    type: 'InviteAlreadyUsedError',
    message: `The invite "${inviteId}" has already been used.`,
    detail: { inviteId },
  }),
} as const;

const statusOf = (invite: RegistrationInvite, now: Instant): RegistrationInviteStatus => {
  if (invite.redemption !== null) return 'used';
  if (invite.revokedAt !== null) return 'revoked';
  if (invite.expiresAt <= now) return 'expired';
  return 'active';
};

const issue = (now: Instant) =>
(
  input: Readonly<{ createdBy: UserId; tokenHash: InviteTokenHash }>,
): RegistrationInviteIssuance => {
  const invite = schema.orThrow({
    id: InviteId.generate(),
    createdBy: input.createdBy,
    createdAt: now,
    expiresAt: Instant.addDuration(now, INVITE_TTL_MS),
    revokedAt: null,
    redemption: null,
  });
  return {
    issued: RegistrationInviteEvent.create(
      invite.id,
      invite,
      'registrationInvite.issued',
      { id: invite.id, createdBy: invite.createdBy, createdAt: invite.createdAt, expiresAt: invite.expiresAt },
      now,
    ),
    tokenHash: input.tokenHash,
  };
};

const revoke =
  (now: Instant) => (invite: RegistrationInvite): Result<RegistrationInviteRevoked, InviteAlreadyUsedError> => {
    if (invite.redemption !== null) return Result.err(InviteAlreadyUsedError.create(invite.id));
    return Result.ok(
      RegistrationInviteEvent.create(
        invite.id,
        { ...invite, revokedAt: now },
        'registrationInvite.revoked',
        { id: invite.id, revokedAt: now },
        now,
      ),
    );
  };

const redeem =
  (now: Instant) =>
  (invite: RegistrationInvite, userId: UserId): Result<RegistrationInviteRedeemed, InvalidInviteError> => {
    if (statusOf(invite, now) !== 'active') return Result.err(InvalidInviteError.create());
    return Result.ok(
      RegistrationInviteEvent.create(
        invite.id,
        { ...invite, redemption: { userId, redeemedAt: now } },
        'registrationInvite.redeemed',
        { id: invite.id, userId, redeemedAt: now },
        now,
      ),
    );
  };

export type RegistrationInviteResolver = Agg.Resolver<InviteId, RegistrationInvite | undefined>;
export type RegistrationInviteResolverByTokenHash = Agg.Resolver<InviteTokenHash, RegistrationInvite | undefined>;

export type RegistrationInviteListItem = Readonly<{
  invite: RegistrationInvite;
  redeemedByUsername: Username | undefined;
}>;
export type RegistrationInvitesResolver = Agg.Resolver<
  Readonly<{ limit: number }>,
  ReadonlyArray<RegistrationInviteListItem>
>;

export type RegistrationInviteIssuedStore = Readonly<{
  store: (issuance: RegistrationInviteIssuance) => RA<void, never>;
}>;
export type RegistrationInviteRevokedStore = Agg.Store<RegistrationInviteRevoked>;
export type InvitedLocalAccountRegisteredStore = Readonly<{
  store: (
    input: Readonly<{ registered: LocalAccountRegistered; redeemed: RegistrationInviteRedeemed }>,
  ) => RA<void, RegistrationClosedError | UsernameAlreadyTakenError | InvalidInviteError>;
}>;

export const RegistrationInvite = {
  ...schema,
  issue,
  revoke,
  redeem,
  statusOf,
} as const;
