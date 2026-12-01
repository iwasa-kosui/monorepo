import { z } from 'zod/v4';

import { Schema } from '../../helper/schema.ts';

const TOKEN_BYTES = 32;

export const InviteTokenSym = Symbol('InviteToken');
const tokenZodType = z.string().min(1).brand(InviteTokenSym).describe('InviteToken');
export type InviteToken = z.output<typeof tokenZodType>;
const tokenSchema = Schema.create<InviteToken, string>(tokenZodType);

export const InviteTokenHashSym = Symbol('InviteTokenHash');
const hashZodType = z.string().regex(/^[0-9a-f]{64}$/).brand(InviteTokenHashSym).describe('InviteTokenHash');
export type InviteTokenHash = z.output<typeof hashZodType>;
const hashSchema = Schema.create<InviteTokenHash, string>(hashZodType);

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

const generate = (): InviteToken =>
  tokenSchema.orThrow(toBase64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES))));

const hash = async (token: string): Promise<InviteTokenHash> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return hashSchema.orThrow(Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(''));
};

export const InviteToken = {
  ...tokenSchema,
  generate,
  hash,
} as const;

export const InviteTokenHash = hashSchema;
