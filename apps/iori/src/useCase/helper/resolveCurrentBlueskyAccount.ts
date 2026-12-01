import type { BlueskyStoredCredentialResolver } from '../../domain/blueskyCredential/blueskyCredential.ts';
import type { BlueskySessionResolver } from '../../domain/blueskyCrosspost/blueskyCrosspost.ts';

export type CurrentBlueskyAccount = Readonly<{ did: string; handle: string | null }>;

type Deps = Readonly<{
  storedResolver: BlueskyStoredCredentialResolver;
  sessionResolver: BlueskySessionResolver;
}>;

export const resolveCurrentBlueskyAccount = async (
  { storedResolver, sessionResolver }: Deps,
): Promise<CurrentBlueskyAccount | undefined> => {
  const stored = await storedResolver.resolve();
  if (stored.ok && stored.val !== undefined) return { did: stored.val.did, handle: stored.val.handle };
  const currentSession = await sessionResolver.resolve();
  return currentSession.ok && currentSession.val !== undefined
    ? { did: currentSession.val.did, handle: currentSession.val.handle }
    : undefined;
};
