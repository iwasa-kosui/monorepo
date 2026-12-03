import { Username } from '../user/username.ts';
import type { AcctLookup } from './accountRelationship.ts';

/**
 * `alice`、`@alice`、`alice@remote.example`、`@alice@remote.example` を、探すアカウントの条件にする。
 * ホストが無いか自サーバーのホストならローカル、それ以外はリモートとして扱う。
 */
export const parseAcct = (acct: string, localHost: string): AcctLookup | undefined => {
  const [username, host, ...rest] = (acct.startsWith('@') ? acct.slice(1) : acct).split('@');
  if (username === undefined || username.length === 0 || rest.length > 0 || host === '') {
    return undefined;
  }
  if (host === undefined || host.toLowerCase() === localHost.toLowerCase()) {
    const parsed = Username.parse(username);
    return parsed.ok ? { type: 'local', username: parsed.val } : undefined;
  }
  return { type: 'remote', username, host: host.toLowerCase() };
};

export const remoteAcctOf = (
  props: Readonly<{ username: string | null | undefined; url: string | null | undefined; uri: string }>,
): string | null => {
  if (props.username === null || props.username === undefined || props.username.length === 0) return null;
  const host = remoteActorHostOf(props);
  return host === undefined ? null : `${props.username}@${host}`;
};

export const remoteActorHostOf = (
  props: Readonly<{ url: string | null | undefined; uri: string }>,
): string | undefined => hostOf(props.url) ?? hostOf(props.uri);

const hostOf = (value: string | null | undefined): string | undefined => {
  if (value === null || value === undefined) return undefined;
  if (!URL.canParse(value)) return undefined;
  const host = new URL(value).host;
  return host === '' ? undefined : host;
};
