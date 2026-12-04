import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';
import type { LocalActor } from '../actor/localActor.ts';
import { AggregateEvent, type DomainEvent } from '../aggregate/event.ts';
import type { Agg } from '../aggregate/index.ts';
import { Instant } from '../instant/instant.ts';
import type { User } from '../user/user.ts';
import { UserId } from '../user/userId.ts';
import { SessionId } from './sessionId.ts';

const zodType = z.object({
  sessionId: SessionId.zodType,
  userId: UserId.zodType,
  expires: Instant.zodType,
}).describe('Session');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);

export type Session = z.output<typeof zodType>;
export type SessionAggregate = Agg.Aggregate<SessionId, 'session', Session>;
export type SessionEvent<
  TAggregateState extends Agg.InferState<SessionAggregate> | undefined,
  TEventName extends string,
  TEventPayload extends Record<string, unknown>,
> = DomainEvent<SessionAggregate, TAggregateState, TEventName, TEventPayload>;

export const SessionEvent = AggregateEvent.createFactory<SessionAggregate>('session');
export type SessionStarted = SessionEvent<Session, 'session.started', Omit<Session, 'sessionId'>>;
export type SessionStartedStore = Agg.SingleEventStore<SessionStarted>;
export type SessionEnded = SessionEvent<undefined, 'session.ended', Pick<Session, 'sessionId' | 'userId'>>;
export type SessionEndedStore = Agg.Store<SessionEnded>;
export type SessionResolver = Agg.Resolver<SessionId, Session | undefined>;
export type SessionWithUserAndActor = Readonly<{
  session: Session;
  user: User | undefined;
  actor: LocalActor | undefined;
}>;
export type SessionWithUserAndActorResolver = Agg.Resolver<SessionId, SessionWithUserAndActor | undefined>;

const startSession = (now: Instant) => (payload: Omit<Session, 'sessionId'>): SessionStarted => {
  const sessionId = SessionId.generate();
  return SessionEvent.create(
    sessionId,
    { ...payload, sessionId },
    'session.started',
    payload,
    now,
  );
};

const endSession = (now: Instant) => (session: Session): SessionEnded =>
  SessionEvent.create(
    session.sessionId,
    undefined,
    'session.ended',
    { sessionId: session.sessionId, userId: session.userId },
    now,
  );

export const Session = {
  ...schema,
  startSession,
  endSession,
  verify: (session: Session, now: Instant): boolean => {
    return session.expires > now;
  },
} as const;

export type SessionExpiredError = Readonly<{
  type: 'SessionExpiredError';
  message: string;
  detail: {
    sessionId: SessionId;
  };
}>;

export const SessionExpiredError = {
  create: (sessionId: SessionId): SessionExpiredError => ({
    type: 'SessionExpiredError',
    message: `The session with ID "${sessionId}" has expired.`,
    detail: { sessionId },
  }),
} as const;
