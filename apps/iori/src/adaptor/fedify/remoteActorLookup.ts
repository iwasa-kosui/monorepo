import type { Actor } from '@fedify/vocab';
import type { RA } from '@iwasa-kosui/result';

import type { Username } from '../../domain/user/username.ts';

export type RemoteActorLookupError = Readonly<{
  type: 'RemoteActorLookupError';
  message: string;
  detail: {
    handle: string;
    reason: string;
    rawResult?: unknown;
  };
}>;

export const RemoteActorLookupError = {
  create: (
    handle: string,
    reason: string,
    rawResult?: unknown,
  ): RemoteActorLookupError => ({
    type: 'RemoteActorLookupError',
    message: `Failed to lookup remote actor "${handle}": ${reason}`,
    detail: { handle, reason, rawResult },
  }),
} as const;

export type RemoteActorLookup = {
  lookup: (params: {
    request: Request;
    handle: string;
    identifier: Username;
  }) => RA<Actor, RemoteActorLookupError>;
};
