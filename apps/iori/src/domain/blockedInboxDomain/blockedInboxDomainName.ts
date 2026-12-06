import { z } from 'zod/v4';

import { Schema } from '../../helper/schema.ts';

export const BlockedInboxDomainNameSym = Symbol('BlockedInboxDomainName');

const MAX_INPUT_LENGTH = 1000;
const MAX_HOSTNAME_LENGTH = 253;
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ALL_DIGITS = /^\d+$/;

const toHostname = (input: string): string => {
  const authority = input.trim().replace(SCHEME, '').split(/[/?#]/, 1)[0] ?? '';
  if (/[@:\s]/.test(authority)) return '';
  try {
    return new URL(`https://${authority}`).hostname.replace(/\.$/, '');
  } catch {
    return '';
  }
};

const isHostname = (hostname: string): boolean => {
  if (hostname.length === 0 || hostname.length > MAX_HOSTNAME_LENGTH) return false;
  const labels = hostname.split('.');
  const topLevel = labels[labels.length - 1] ?? '';
  return labels.length >= 2 && labels.every((label) => LABEL.test(label)) && !ALL_DIGITS.test(topLevel);
};

const zodType = z
  .string()
  .max(MAX_INPUT_LENGTH)
  .transform(toHostname)
  .pipe(z.string().refine(isHostname, 'The value is not a valid domain name.').brand(BlockedInboxDomainNameSym))
  .describe('BlockedInboxDomainName');
export type BlockedInboxDomainName = z.output<typeof zodType>;

const schema = Schema.create<BlockedInboxDomainName, string>(zodType);

/**
 * 受信を拒否するドメインの名前。小文字のホスト名に正規化する。
 * スキーム、パス、末尾のドットは取り除き、国際化ドメイン名は punycode にする。
 * ポート、ユーザー情報、IP アドレス、ドットを含まない名前は不正な値として拒否する。
 */
export const BlockedInboxDomainName = {
  ...schema,
} as const;
