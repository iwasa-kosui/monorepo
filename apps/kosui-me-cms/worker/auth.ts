import type { Env } from './env.ts';
import { CmsError } from './errors.ts';
import type { AppCredentials, StoredSession } from './store.ts';

const HEADERS = { accept: 'application/json', 'user-agent': 'kosui-me-cms' };
const SESSION_DAYS = 90;

export const randomToken = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)));

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

const sha256 = async (value: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));

/** セッションの ID はハッシュだけを保存する */
export const hashToken = async (value: string): Promise<string> => base64Url(await sha256(value));

/** GitHub App の作成画面へ渡す設定。権限は記事の編集に要るものだけにする */
export const appManifest = (env: Env): string =>
  JSON.stringify({
    name: 'kosui-me-cms',
    url: env.ORIGIN,
    redirect_url: `${env.ORIGIN}/setup/callback`,
    callback_urls: [`${env.ORIGIN}/auth/callback`],
    setup_url: `${env.ORIGIN}/auth/login`,
    public: false,
    default_permissions: { contents: 'write', pull_requests: 'write', actions: 'read', metadata: 'read' },
    default_events: [],
    hook_attributes: { url: `${env.ORIGIN}/`, active: false },
  });

/** 作成された App の認証情報を受け取る。オーナー以外が作った App は受け付けない */
export const convertManifest = async (env: Env, code: string): Promise<AppCredentials> => {
  const response = await fetch(`${env.GITHUB_API_URL}/app-manifests/${encodeURIComponent(code)}/conversions`, {
    method: 'POST',
    headers: HEADERS,
  });
  if (!response.ok) throw new CmsError('github', 'GitHub App の情報を取得できませんでした');
  const app = await response.json<
    { slug: string; client_id: string; client_secret: string; owner: { id: number } | null }
  >();
  if (String(app.owner?.id) !== env.OWNER_GITHUB_ID) {
    throw new CmsError('unauthorized', 'サイトの所有者のアカウントで GitHub App を作成してください');
  }
  return { slug: app.slug, clientId: app.client_id, clientSecret: app.client_secret };
};

export const authorizeUrl = async (env: Env, app: AppCredentials, state: string, verifier: string): Promise<string> => {
  const url = new URL(`${env.GITHUB_WEB_URL}/login/oauth/authorize`);
  url.search = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: `${env.ORIGIN}/auth/callback`,
    state,
    code_challenge: base64Url(await sha256(verifier)),
    code_challenge_method: 'S256',
    allow_signup: 'false',
  }).toString();
  return url.toString();
};

type Tokens = Pick<StoredSession, 'accessToken' | 'accessExpiresAt' | 'refreshToken'>;

const requestTokens = async (env: Env, app: AppCredentials, params: Record<string, string>): Promise<Tokens> => {
  const response = await fetch(`${env.GITHUB_WEB_URL}/login/oauth/access_token`, {
    method: 'POST',
    headers: { ...HEADERS, 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: app.clientId, client_secret: app.clientSecret, ...params }),
  });
  if (response.status >= 500) throw new CmsError('github', 'GitHub に接続できません。少し待ってからやり直してください');
  const result = await response.json<{ access_token?: string; expires_in?: number; refresh_token?: string }>();
  // 失敗しても 200 が返り、本文にエラーが入る
  if (!result.access_token) {
    throw new CmsError('unauthorized', 'GitHub のログインが切れました。もう一度ログインしてください');
  }
  return {
    accessToken: result.access_token,
    accessExpiresAt: result.expires_in ? Date.now() + result.expires_in * 1000 : null,
    refreshToken: result.refresh_token ?? null,
  };
};

export const signIn = async (
  env: Env,
  app: AppCredentials,
  code: string,
  verifier: string,
): Promise<StoredSession> => {
  const tokens = await requestTokens(env, app, {
    code,
    code_verifier: verifier,
    redirect_uri: `${env.ORIGIN}/auth/callback`,
  });
  const response = await fetch(`${env.GITHUB_API_URL}/user`, {
    headers: { ...HEADERS, authorization: `Bearer ${tokens.accessToken}` },
  });
  if (!response.ok) throw new CmsError('github', 'GitHub のアカウントを確認できませんでした');
  const user = await response.json<{ id: number; login: string }>();
  if (String(user.id) !== env.OWNER_GITHUB_ID) {
    throw new CmsError('unauthorized', 'このアカウントではログインできません');
  }
  return { ...tokens, login: user.login, expiresAt: Date.now() + SESSION_DAYS * 86_400_000 };
};

export const needsRefresh = (session: StoredSession): boolean =>
  session.accessExpiresAt !== null && session.accessExpiresAt < Date.now() + 5 * 60_000;

export const refresh = async (env: Env, app: AppCredentials, session: StoredSession): Promise<StoredSession> => {
  if (session.refreshToken === null) {
    throw new CmsError('unauthorized', 'GitHub のログインが切れました。もう一度ログインしてください');
  }
  return {
    ...session,
    ...await requestTokens(env, app, { grant_type: 'refresh_token', refresh_token: session.refreshToken }),
  };
};
