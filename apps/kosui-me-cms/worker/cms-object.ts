import { DurableObject } from 'cloudflare:workers';
import { type Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';

import {
  BranchSchema,
  CreateDraftSchema,
  type Draft,
  type ErrorBody,
  PushSchema,
  SaveDraftSchema,
  type Session,
} from '../shared/api.ts';
import { ContentPathSchema } from '../shared/content.ts';
import {
  autoPush,
  autoPushAt,
  deployStatus,
  listArticles,
  openArticle,
  previewStatus,
  publishDraft,
  pushDraft,
  recordPushError,
  refreshDraft,
  UPLOAD_PATH,
} from './articles.ts';
import {
  appManifest,
  authorizeUrl,
  convertManifest,
  hashToken,
  needsRefresh,
  randomToken,
  refresh,
  signIn,
} from './auth.ts';
import type { Env } from './env.ts';
import { CmsError } from './errors.ts';
import { createGitHub, type GitHub, toCmsError } from './github.ts';
import { imageType } from './image.ts';
import { messagePage, setupPage } from './pages.ts';
import { createStore, type Store, type StoredDraft, type StoredSession } from './store.ts';

const SESSION = '__Host-session';
const FLOW = '__Host-flow';
const MAX_IMAGE_BYTES = 1_900_000;
const UNUSED_IMAGE_MS = 7 * 86_400_000;

type App = { Bindings: Env; Variables: { github: GitHub; session: StoredSession } };

const parseWith = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const result = schema.safeParse(value);
  if (!result.success) throw new CmsError('invalid', result.error.issues.map((i) => i.message).join('\n'));
  return result.data;
};

const branchParam = (value: string | undefined): string | null =>
  value === undefined || value === '' ? null : parseWith(BranchSchema, value);

const toDraft = ({ baseSha: _, ...draft }: StoredDraft): Draft => draft;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class CmsObject extends DurableObject<Env> {
  readonly #store: Store;
  readonly #app: Hono<App>;
  readonly #refreshing = new Map<string, Promise<StoredSession>>();
  readonly #writing = new Set<string>();
  readonly #autoPushing = new Map<string, Promise<void>>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#store = createStore(ctx.storage.sql);
    this.#app = this.#routes();
  }

  override async fetch(request: Request): Promise<Response> {
    return this.#app.fetch(request, this.env);
  }

  /** 同時に来たリクエストが同じ更新トークンを使うと、2 つ目が失敗してログアウトになる。1 回にまとめる */
  #refreshSession(idHash: string, session: StoredSession): Promise<StoredSession> {
    const running = this.#refreshing.get(idHash);
    if (running) return running;
    const app = this.#store.app();
    if (app === null) throw new CmsError('unauthorized', 'GitHub App が設定されていません');
    const promise = refresh(this.env, app, session)
      .then((next) => {
        this.#store.saveSession(idHash, next);
        return next;
      })
      .finally(() => this.#refreshing.delete(idHash));
    this.#refreshing.set(idHash, promise);
    return promise;
  }

  /** 期限が近ければ更新したうえで、その人のトークンで GitHub を呼ぶ */
  async #signIn({ idHash, session }: Readonly<{ idHash: string; session: StoredSession }>) {
    const current = needsRefresh(session) ? await this.#refreshSession(idHash, session) : session;
    const github = createGitHub({
      apiUrl: this.env.GITHUB_API_URL,
      repository: this.env.GITHUB_REPOSITORY,
      token: current.accessToken,
      fetch: (...args) => fetch(...args),
    });
    return { session: current, github };
  }

  get #delayMs(): number {
    return Number(this.env.AUTO_PUSH_SECONDS) * 1000;
  }

  async #wake(at: number): Promise<void> {
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current > at) await this.ctx.storage.setAlarm(at);
  }

  /** 書く手が止まった下書きを push する。画面を閉じていても進む */
  override async alarm(): Promise<void> {
    const store = this.#store;
    const now = Date.now();
    const due = store.drafts().filter((draft) => (autoPushAt(draft, this.#delayMs) ?? Infinity) <= now);
    let github: GitHub | null = null;
    let failure: unknown = new CmsError('unauthorized', 'ログインが切れています。ログインし直すと push します');
    const latest = store.latestSession(now);
    if (due.length > 0 && latest !== null) {
      try {
        ({ github } = await this.#signIn(latest));
      } catch (error) {
        failure = error;
      }
    }
    for (const { id } of due) {
      const draft = store.draft(id);
      if (draft === null || this.#writing.has(id)) continue;
      const deps = { store, now: () => new Date(), wait };
      if (github === null) {
        recordPushError(deps, draft, failure);
        continue;
      }
      const promise = autoPush({ ...deps, github }, draft).finally(() => this.#autoPushing.delete(id));
      this.#autoPushing.set(id, promise);
      await promise;
    }
    const next = Math.min(...store.drafts().map((draft) => autoPushAt(draft, this.#delayMs) ?? Infinity));
    // 手動の push と重なって見送ったものは、すぐには試さない
    if (next !== Infinity) await this.#wake(Math.max(next, Date.now() + 5000));
  }

  /** 二重に押しても push や公開が並んで走らないよう、下書きごとに 1 つずつ行う */
  async #exclusive<T>(id: string, run: () => Promise<T>): Promise<T> {
    if (this.#writing.has(id)) throw new CmsError('conflict', '前の処理が終わっていません。少し待ってください');
    this.#writing.add(id);
    try {
      await this.#autoPushing.get(id);
      return await run();
    } finally {
      this.#writing.delete(id);
    }
  }

  #routes(): Hono<App> {
    const store = this.#store;
    const app = new Hono<App>();

    const draftOf = (c: Context<App>): StoredDraft => {
      const draft = store.draft(c.req.param('id') ?? '');
      if (draft === null) throw new CmsError('not_found', '下書きが見つかりません');
      return draft;
    };

    app.onError((error, c) => {
      const known = toCmsError(error);
      if (known === undefined) console.error(error);
      const message = known?.message ?? 'サーバーでエラーが起きました';
      if (!c.req.path.startsWith('/api/')) return messagePage(c, message, known?.status ?? 500);
      return c.json<ErrorBody>({ code: known?.code ?? 'github', message }, known?.status ?? 500);
    });

    app.use(async (c, next) => {
      // クッキーだけで操作できるので、ほかのサイトからの書き込みを断る
      if (!['GET', 'HEAD'].includes(c.req.method) && c.req.header('origin') !== c.env.ORIGIN) {
        throw new CmsError('unauthorized', 'このサイト以外からの操作はできません');
      }
      await next();
      c.header('cache-control', 'no-store');
      c.header('x-content-type-options', 'nosniff');
      // 設定画面から GitHub へフォームを送るとき、Origin を null にしない
      c.header('referrer-policy', 'strict-origin-when-cross-origin');
    });

    const startFlow = (c: Context<App>) => {
      const flow = { state: randomToken(), verifier: randomToken() };
      setCookie(c, FLOW, `${flow.state}.${flow.verifier}`, {
        path: '/',
        secure: true,
        httpOnly: true,
        sameSite: 'Lax',
        maxAge: 3600,
      });
      return flow;
    };
    const finishFlow = (c: Context<App>) => {
      const [state, verifier] = (getCookie(c, FLOW) ?? '').split('.');
      deleteCookie(c, FLOW, { path: '/', secure: true });
      const code = c.req.query('code');
      if (!state || !verifier || !code || c.req.query('state') !== state) {
        throw new CmsError('invalid', '手続きの有効期限が切れました。最初からやり直してください');
      }
      return { code, verifier };
    };

    // 誰でも開けるが、オーナーが所有する App しか登録されない。App を消してしまったときの作り直しにも使う
    app.get('/setup', (c) => {
      const { state } = startFlow(c);
      return setupPage(c, `${c.env.GITHUB_WEB_URL}/settings/apps/new?state=${state}`, appManifest(c.env));
    });
    app.get('/setup/callback', async (c) => {
      const { code } = finishFlow(c);
      const credentials = await convertManifest(c.env, code);
      store.saveApp(credentials);
      return c.redirect(`${c.env.GITHUB_WEB_URL}/apps/${credentials.slug}/installations/new`);
    });

    app.get('/auth/login', async (c) => {
      const credentials = store.app();
      if (credentials === null) return c.redirect('/setup');
      const { state, verifier } = startFlow(c);
      return c.redirect(await authorizeUrl(c.env, credentials, state, verifier));
    });
    app.get('/auth/callback', async (c) => {
      const { code, verifier } = finishFlow(c);
      const credentials = store.app();
      if (credentials === null) return c.redirect('/setup');
      const session = await signIn(c.env, credentials, code, verifier);
      const id = randomToken();
      store.deleteExpiredSessions(Date.now());
      store.saveSession(await hashToken(id), session);
      // ログインが切れて止まっていた push を再開する
      for (const { id: draftId } of store.drafts()) {
        const draft = store.draft(draftId);
        if (draft?.pushError?.code === 'unauthorized') store.saveDraft({ ...draft, pushError: null });
      }
      await this.#wake(Date.now());
      setCookie(c, SESSION, id, {
        path: '/',
        secure: true,
        httpOnly: true,
        sameSite: 'Lax',
        expires: new Date(session.expiresAt),
      });
      return c.redirect('/');
    });

    const sessionOf = async (c: Context<App>) => {
      const id = getCookie(c, SESSION);
      if (!id) return null;
      const idHash = await hashToken(id);
      const session = store.session(idHash, Date.now());
      return session ? { idHash, session } : null;
    };

    app.get('/api/session', async (c) => {
      const current = await sessionOf(c);
      return c.json<Session>({ configured: store.app() !== null, login: current?.session.login ?? null });
    });
    app.post('/auth/logout', async (c) => {
      const current = await sessionOf(c);
      if (current) store.deleteSession(current.idHash);
      deleteCookie(c, SESSION, { path: '/', secure: true });
      return c.body(null, 204);
    });

    app.use('/api/*', async (c, next) => {
      const current = await sessionOf(c);
      if (current === null) throw new CmsError('unauthorized', 'ログインしてください');
      const { session, github } = await this.#signIn(current);
      c.set('session', session);
      c.set('github', github);
      await next();
    });

    const deps = (c: Context<App>) => ({ github: c.get('github'), store, now: () => new Date(), wait });

    /** ブランチの変更を取り込む。GitHub につながらなくても、下書きは開けるようにする */
    const latestOf = (c: Context<App>, draft: StoredDraft): Promise<StoredDraft> =>
      refreshDraft(deps(c), draft).catch(() => store.draft(draft.id) ?? draft);

    app.get(
      '/api/pulls',
      async (c) =>
        c.json(
          (await c.get('github').openPulls()).map(({ number, title, branch, url }) => ({ number, title, branch, url })),
        ),
    );
    app.get('/api/articles', async (c) => c.json(await listArticles(deps(c), branchParam(c.req.query('branch')))));
    app.get('/api/article', async (c) => {
      const path = parseWith(ContentPathSchema, c.req.query('path'));
      const branch = branchParam(c.req.query('branch'));
      const draft = store.draftFor(path, branch);
      return c.json(
        draft ? { draft: toDraft(await latestOf(c, draft)) } : { opened: await openArticle(deps(c), path, branch) },
      );
    });

    app.get('/api/drafts', (c) => c.json(store.drafts()));
    app.post('/api/drafts', async (c) => {
      const { baseSha, ...input } = parseWith(CreateDraftSchema, await c.req.json());
      if (input.path !== null && store.draftFor(input.path, input.branch) !== null) {
        throw new CmsError('stale_draft', '別の画面でこの記事の下書きが作られています。開き直してください');
      }
      const draft: StoredDraft = {
        ...input,
        baseSha,
        id: crypto.randomUUID(),
        rev: 1,
        pushedRev: null,
        created: input.path === null,
        pushError: null,
        updatedAt: new Date().toISOString(),
      };
      store.saveDraft(draft);
      if (draft.branch !== null) await this.#wake(Date.now() + this.#delayMs);
      return c.json(toDraft(draft), 201);
    });
    app.get('/api/drafts/:id', async (c) => c.json(toDraft(await latestOf(c, draftOf(c)))));
    // 編集中に自動 push の結果を確かめる。本文は取り込まない
    app.get('/api/drafts/:id/state', (c) => c.json(toDraft(draftOf(c))));
    app.put('/api/drafts/:id', async (c) => {
      const { source, rev } = parseWith(SaveDraftSchema, await c.req.json());
      const draft = draftOf(c);
      if (draft.rev !== rev) {
        throw new CmsError('stale_draft', '別の画面でこの下書きが変更されています。開き直してください');
      }
      const next = { ...draft, source, rev: rev + 1, updatedAt: new Date().toISOString() };
      store.saveDraft(next);
      if (next.branch !== null) await this.#wake(Date.now() + this.#delayMs);
      return c.json(toDraft(next));
    });
    app.delete('/api/drafts/:id', (c) => {
      const { id } = draftOf(c);
      store.deleteDraft(id);
      return c.body(null, 204);
    });

    const currentDraft = async (c: Context<App>) => {
      const { rev, overwrite } = parseWith(PushSchema, await c.req.json());
      const draft = draftOf(c);
      if (draft.rev !== rev) {
        throw new CmsError('stale_draft', '別の画面でこの下書きが変更されています。開き直してください');
      }
      return { draft, overwrite };
    };
    app.post('/api/drafts/:id/push', async (c) => {
      const { draft, pull } = await this.#exclusive(
        draftOf(c).id,
        async () => pushDraft(deps(c), await currentDraft(c)),
      );
      const { headSha: _, state: __, ...rest } = pull;
      return c.json({ draft: toDraft(draft), pull: rest });
    });
    app.post('/api/drafts/:id/publish', async (c) => {
      return c.json(await this.#exclusive(draftOf(c).id, async () => publishDraft(deps(c), await currentDraft(c))));
    });

    app.get('/api/preview', async (c) => {
      const branch = branchParam(c.req.query('branch'));
      return c.json(branch === null ? { pull: null, preview: null } : await previewStatus(deps(c), branch));
    });
    app.get(
      '/api/deploy',
      async (c) =>
        c.json(await deployStatus(deps(c), parseWith(z.string().regex(/^[0-9a-f]{40}$/), c.req.query('sha')))),
    );

    app.post('/api/images', async (c) => {
      const bytes = new Uint8Array(await c.req.arrayBuffer());
      if (bytes.length > MAX_IMAGE_BYTES) throw new CmsError('invalid', '画像が大きすぎます');
      const type = imageType(bytes);
      if (type === null) throw new CmsError('invalid', '対応していない画像の形式です（WebP・PNG・JPEG・GIF）');
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const name = `${[...digest.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')}.${type.extension}`;
      store.deleteUnusedImages(Date.now() - UNUSED_IMAGE_MS);
      store.saveImage({ name, type: type.mime, bytes }, Date.now());
      return c.json({ path: `${UPLOAD_PATH}${name}` }, 201);
    });
    app.get('/api/images/:name', (c) => {
      const image = store.image(c.req.param('name'));
      if (image === null) {
        return c.redirect(`${c.env.SITE_ORIGIN}${UPLOAD_PATH}${encodeURIComponent(c.req.param('name'))}`);
      }
      return c.body(image.bytes.slice().buffer, 200, { 'content-type': image.type });
    });

    app.notFound((c) => c.json<ErrorBody>({ code: 'not_found', message: '見つかりません' }, 404));
    return app;
  }
}
