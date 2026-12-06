import type { Agg } from '../aggregate/index.ts';
import { Secret } from '../oauth/secret.ts';
import { InviteToken, type InviteTokenHash } from './inviteToken.ts';

export type OwnerInviteCodeHashResolver = Agg.Resolver<void, InviteTokenHash | undefined>;

const hashConfigured = async (configured: string | undefined): Promise<InviteTokenHash | undefined> => {
  const code = configured?.trim();
  return code === undefined || code === '' ? undefined : InviteToken.hash(code);
};

const matches = async (expected: InviteTokenHash, input: string): Promise<boolean> =>
  Secret.timingSafeEqual(await InviteToken.hash(input), expected);

export const OwnerInviteCode = {
  hashConfigured,
  matches,
} as const;
