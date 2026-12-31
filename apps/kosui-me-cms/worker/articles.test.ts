import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';

import { createFakeGitHub } from '../dev/fake-github.ts';
import type { ErrorCode } from '../shared/api.ts';
import {
  autoPush,
  autoPushAt,
  listArticles,
  openArticle,
  previewStatus,
  publishDraft,
  pushDraft,
  refreshDraft,
} from './articles.ts';
import { CmsError } from './errors.ts';
import { createGitHub } from './github.ts';
import { createStore, type Sql, type StoredDraft } from './store.ts';

const repository = 'iwasa-kosui/monorepo';
const dir = 'apps/kosui-me/src/content/posts';
const existing = `${dir}/2026-01-01-old.mdx`;
const article = (name: string, body = '本文') =>
  `---\ntitle: "題"\ndate: "2026-01-01T00:00:00+09:00"\nslug: "posts/2026/01/01/${name}"\n---\n\n${body}\n`;

const memorySql = (): Sql => {
  const db = new DatabaseSync(':memory:');
  return {
    exec: (query, ...bindings) => {
      const rows = db.prepare(query).all(...bindings.map((v) => v instanceof ArrayBuffer ? new Uint8Array(v) : v));
      return { toArray: () => rows };
    },
  };
};

const setup = () => {
  const fake = createFakeGitHub({ repository, ownerId: 1, files: new Map([[existing, article('old')]]) });
  const store = createStore(memorySql());
  const github = createGitHub({
    apiUrl: 'https://github.test/api',
    repository,
    token: 'token',
    fetch: (input, init) => fake.handle(new Request(input as string, init as RequestInit)),
  });
  const save = (draft: Partial<StoredDraft>): StoredDraft => {
    const saved: StoredDraft = {
      id: 'abcdef-1',
      collection: 'posts',
      path: null,
      branch: null,
      baseSha: null,
      source: article('new'),
      rev: 1,
      pushedRev: null,
      created: draft.path === undefined || draft.path === null,
      pushError: null,
      updatedAt: '2026-01-01T00:00:00.000Z',
      ...draft,
    };
    store.saveDraft(saved);
    return saved;
  };
  return { fake, store, save, github, deps: { github, store, now: () => new Date(0), wait: async () => {} } };
};

const code = async (promise: Promise<unknown>): Promise<ErrorCode | undefined> => {
  try {
    await promise;
    return undefined;
  } catch (error) {
    if (error instanceof CmsError) return error.code;
    throw error;
  }
};

let t: ReturnType<typeof setup>;
beforeEach(() => void (t = setup()));

describe('pushDraft', () => {
  it('新しい記事を cms/ のブランチへ push して PR を作り、main は変えない', async () => {
    const { draft, pull } = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    expect(draft).toMatchObject({
      path: `${dir}/2026-01-01-new.mdx`,
      branch: 'cms/2026-01-01-new-abcdef',
      pushedRev: 1,
    });
    expect(t.fake.read(draft.path ?? '', draft.branch ?? '')).toBe(article('new'));
    expect(t.fake.read(draft.path ?? '')).toBeUndefined();
    expect(pull).toMatchObject({ number: 1200, branch: draft.branch });
  });

  it('2 回目の push は、同じブランチと PR に積む', async () => {
    const first = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    const next = t.save({ ...first.draft, source: article('new', '直した本文'), rev: 2 });
    const second = await pushDraft(t.deps, { draft: next, overwrite: false });
    expect(second.draft.branch).toBe(first.draft.branch);
    expect(second.pull.number).toBe(first.pull.number);
    expect(t.fake.read(second.draft.path ?? '', second.draft.branch ?? '')).toContain('直した本文');
  });

  it('開いているほかのブランチの記事は、そのブランチへ push する', async () => {
    t.fake.commit('claude/article', existing, article('old', 'ブランチの本文'));
    t.fake.openPull('claude/article', 'PR');
    const opened = await openArticle(t.deps, existing, 'claude/article');
    const draft = t.save({
      path: existing,
      branch: 'claude/article',
      baseSha: opened.sha,
      source: article('old', '直した'),
    });
    const { pull } = await pushDraft(t.deps, { draft, overwrite: false });
    expect(pull.branch).toBe('claude/article');
    expect(t.fake.read(existing, 'claude/article')).toContain('直した');
    expect(t.fake.branches()).toEqual(['main', 'claude/article']);
  });

  it('開いたあとに記事が変わっていれば止め、上書きを選べば進む', async () => {
    const opened = await openArticle(t.deps, existing, null);
    t.fake.commit('main', existing, article('old', 'ほかの場所での変更'));
    const draft = t.save({ path: existing, baseSha: opened.sha, source: article('old', '自分の変更') });
    expect(await code(pushDraft(t.deps, { draft, overwrite: false }))).toBe('conflict');
    expect(await code(pushDraft(t.deps, { draft, overwrite: true }))).toBeUndefined();
  });

  it('同じ slug の記事がファイル名を変えて存在すれば止める', async () => {
    t.fake.commit('main', `${dir}/other-name.mdx`, article('new'));
    expect(await code(pushDraft(t.deps, { draft: t.save({}), overwrite: false }))).toBe('conflict');
  });

  it.each([
    ['タイトルがない', article('new').replace('"題"', '""')],
    ['日時が正しくない', article('new').replace('2026-01-01T00:00:00+09:00', '未定')],
    ['MDX が壊れている', article('new', '<Figure name="a">')],
  ])('%s記事は、GitHub に触れずに断る', async (_, source) => {
    expect(await code(pushDraft(t.deps, { draft: t.save({ source }), overwrite: false }))).toBe('invalid');
    expect(t.fake.calls).toEqual([]);
  });

  it('本文で使っている画像だけを、記事と一緒にコミットする', async () => {
    const image = { type: 'image/png', bytes: new Uint8Array([1, 2, 3]) };
    t.store.saveImage({ ...image, name: '0123456789abcdef.png' }, 0);
    t.store.saveImage({ ...image, name: 'ffffffffffffffff.png' }, 0);
    const source = article('new', '![図](/images/uploads/0123456789abcdef.png)');
    const { draft } = await pushDraft(t.deps, { draft: t.save({ source }), overwrite: false });
    const uploads = 'apps/kosui-me/public/images/uploads';
    expect(t.fake.read(`${uploads}/0123456789abcdef.png`, draft.branch ?? '')).toBe('\u0001\u0002\u0003');
    expect(t.fake.read(`${uploads}/ffffffffffffffff.png`, draft.branch ?? '')).toBeUndefined();
  });

  it('PR が別の場所で merge されたあとは、main から新しいブランチを作る', async () => {
    const first = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    await t.github.mergePull(first.pull.number, { sha: first.pull.headSha, method: 'squash' });
    const next = t.save({ ...first.draft, source: article('new', '続き'), rev: 2 });
    const second = await pushDraft(t.deps, { draft: next, overwrite: false });
    expect(second.draft.branch).toBe('cms/2026-01-01-new-abcdef-2');
    expect(second.pull.number).not.toBe(first.pull.number);
  });
});

describe('公開していない記事の URL を変える', () => {
  it('同じ PR の中で、前のファイルを消して移す', async () => {
    const first = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    const second = await pushDraft(t.deps, {
      draft: t.save({ ...first.draft, source: article('renamed'), rev: 2 }),
      overwrite: false,
    });
    const branch = first.draft.branch ?? '';
    expect(second.draft).toMatchObject({ path: `${dir}/2026-01-01-renamed.mdx`, branch, created: true });
    expect(t.fake.read(`${dir}/2026-01-01-renamed.mdx`, branch)).toBe(article('renamed'));
    expect(t.fake.read(`${dir}/2026-01-01-new.mdx`, branch)).toBeUndefined();
    expect(t.fake.read(existing, branch)).toBeDefined();
  });

  it('移す先に記事があれば止める', async () => {
    const { draft } = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    const next = t.save({ ...draft, source: article('old'), rev: 2 });
    expect(await code(pushDraft(t.deps, { draft: next, overwrite: false }))).toBe('conflict');
    expect(t.fake.read(existing, draft.branch ?? '')).toBe(article('old'));
  });

  it('main に入ったあとは変えられない', async () => {
    const { draft, pull } = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    await t.github.mergePull(pull.number, { sha: pull.headSha, method: 'squash' });
    const next = t.save({ ...draft, source: article('renamed'), rev: 2 });
    expect(await code(pushDraft(t.deps, { draft: next, overwrite: false }))).toBe('invalid');
  });
});

describe('自動 push', () => {
  const edited = async () => {
    const { draft } = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    return t.save({ ...draft, source: article('new', '続き'), rev: 2 });
  };

  it('push 先が決まっていて、push していない変更があるときだけ行う', async () => {
    const at = Date.parse('2026-01-01T00:00:00.000Z') + 30_000;
    expect(autoPushAt(t.save({}), 30_000)).toBeNull();
    const draft = await edited();
    expect(autoPushAt(draft, 30_000)).toBe(at);
    await autoPush(t.deps, draft);
    expect(t.fake.read(draft.path ?? '', draft.branch ?? '')).toContain('続き');
    expect(t.store.draft(draft.id)).toMatchObject({ pushedRev: 2, pushError: null });
    expect(autoPushAt(t.store.draft(draft.id) ?? draft, 30_000)).toBeNull();
  });

  it('ほかの場所での変更を上書きせず、次に編集するまで試さない', async () => {
    const draft = await edited();
    t.fake.commit(draft.branch ?? '', draft.path ?? '', article('new', 'ほかの場所'));
    await autoPush(t.deps, draft);
    const failed = t.store.draft(draft.id) ?? draft;
    expect(failed).toMatchObject({ pushedRev: 1, pushError: { code: 'conflict', retryAt: null } });
    expect(t.fake.read(draft.path ?? '', draft.branch ?? '')).toContain('ほかの場所');
    expect(autoPushAt(failed, 30_000)).toBeNull();
    expect(autoPushAt({ ...failed, rev: 3 }, 30_000)).not.toBeNull();
  });

  it('PR が閉じていれば、勝手に新しい PR を作らない', async () => {
    const draft = await edited();
    const pull = t.fake.pulls[0];
    if (pull) pull.state = 'closed';
    await autoPush(t.deps, draft);
    expect(t.store.draft(draft.id)?.pushError?.code).toBe('conflict');
    expect(t.fake.pulls).toHaveLength(1);
  });

  it('通信の失敗は、間隔を空けて数回だけ試す', async () => {
    let draft = await edited();
    const deps = { ...t.deps, github: { ...t.github, head: async () => Promise.reject(new TypeError('network')) } };
    const times: (number | null | undefined)[] = [];
    for (let i = 0; i < 6; i++) {
      await autoPush(deps, draft);
      draft = t.store.draft(draft.id) ?? draft;
      times.push(draft.pushError?.retryAt);
    }
    expect(times).toEqual([30_000, 60_000, 120_000, 240_000, 480_000, null]);
  });

  it('push している間に削除された下書きを作り直さない', async () => {
    const draft = await edited();
    const deps = {
      ...t.deps,
      github: {
        ...t.github,
        commit: async (...args: Parameters<typeof t.github.commit>) => {
          t.store.deleteDraft(draft.id);
          return t.github.commit(...args);
        },
      },
    };
    await autoPush(deps, draft);
    expect(t.store.draft(draft.id)).toBeNull();
  });
});

describe('refreshDraft', () => {
  it('push 済みの下書きだけに、ブランチの変更を取り込む', async () => {
    const { draft } = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
    expect(await refreshDraft(t.deps, draft)).toEqual(draft);
    t.fake.commit(draft.branch ?? '', draft.path ?? '', article('new', 'ほかの場所'));
    const next = await refreshDraft(t.deps, draft);
    expect(next).toMatchObject({ source: article('new', 'ほかの場所'), rev: 2, pushedRev: 2 });
    const mine = t.save({ ...next, source: article('new', '自分'), rev: 3 });
    t.fake.commit(draft.branch ?? '', draft.path ?? '', article('new', 'さらに'));
    expect((await refreshDraft(t.deps, mine)).source).toBe(article('new', '自分'));
  });
});

it('前の版で作られた表に、足りない列を加える', () => {
  const sql = memorySql();
  sql.exec(`CREATE TABLE drafts (id TEXT PRIMARY KEY, collection TEXT NOT NULL, path TEXT, branch TEXT, base_sha TEXT,
    source TEXT NOT NULL, rev INTEGER NOT NULL, pushed_rev INTEGER, updated_at TEXT NOT NULL)`);
  sql.exec('INSERT INTO drafts VALUES (\'a\', \'posts\', NULL, NULL, NULL, \'\', 1, NULL, \'\')');
  createStore(sql);
  expect(createStore(sql).draft('a')).toMatchObject({ id: 'a', created: false, pushError: null });
});

describe('publishDraft', () => {
  it('merge して main に反映し、ブランチと下書きを片付ける', async () => {
    const draft = t.save({});
    t.fake.failMerges(2);
    const { sha } = await publishDraft(t.deps, { draft, overwrite: false });
    expect(sha).toMatch(/^[0-9a-f]{40}$/);
    expect(t.fake.read(`${dir}/2026-01-01-new.mdx`)).toBe(article('new'));
    expect(t.fake.branches()).toEqual(['main']);
    expect(t.store.draft(draft.id)).toBeNull();
  });

  it('merge できなければ、PR と下書きを残す', async () => {
    const draft = t.save({});
    t.fake.failMerges(100);
    expect(await code(publishDraft(t.deps, { draft, overwrite: false }))).toBe('not_mergeable');
    expect(t.store.draft(draft.id)?.branch).toBe('cms/2026-01-01-new-abcdef');
    expect(t.fake.pulls[0]?.state).toBe('open');
  });

  it('公開している間に保存された編集を消さない', async () => {
    const draft = t.save({});
    const deps = {
      ...t.deps,
      wait: async () => void t.save({ ...t.store.draft(draft.id), source: article('new', '続き'), rev: 2 }),
    };
    t.fake.failMerges(1);
    await publishDraft(deps, { draft, overwrite: false });
    expect(t.store.draft(draft.id)).toMatchObject({ source: article('new', '続き'), rev: 2, pushedRev: 1 });
  });

  it('コミットと PR に、メンションになる文字列を書かない', async () => {
    await publishDraft(t.deps, {
      draft: t.save({ source: article('new', '@someone').replace('"題"', '"@someone"') }),
      overwrite: false,
    });
    expect([...t.fake.messages(), ...t.fake.pulls.flatMap((p) => [p.title, p.body])].join()).not.toContain('@');
  });
});

it('listArticles は、変わったファイルだけを読み直し、PR で変わった記事に印を付ける', async () => {
  await listArticles(t.deps, null);
  t.fake.commit('claude/article', existing, article('old', '変更'));
  t.fake.openPull('claude/article', 'PR');
  expect(await listArticles(t.deps, 'claude/article')).toMatchObject([{ path: existing, changed: true }]);
  t.fake.calls.length = 0;
  expect(await listArticles(t.deps, null)).toMatchObject([{ path: existing, changed: false }]);
  expect(t.fake.calls).toEqual(['POST /api/graphql']);
});

it('previewStatus は、GitHub Actions が書いた URL だけを使う', async () => {
  const { draft } = await pushDraft(t.deps, { draft: t.save({}), overwrite: false });
  const { preview } = await previewStatus(t.deps, draft.branch ?? '');
  expect(preview).toMatchObject({ state: 'success', url: 'https://cms-2026-01-01-new-abcdef.kosui-me.pages.dev' });
});
