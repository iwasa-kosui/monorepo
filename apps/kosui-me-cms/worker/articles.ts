import type { ArticleSummary, DeployStatus, Opened, PreviewStatus, PublishResult } from '../shared/api.ts';
import {
  collectionOf,
  CONTENT_ROOT,
  IMAGE_ROOT,
  pathForSlug,
  readMeta,
  sitePath,
  splitSource,
  validateMeta,
} from '../shared/content.ts';
import { parseMdx } from '../src/markdown/parse.ts';
import { CmsError } from './errors.ts';
import { type GitHub, GitHubError, type PullDetail, type TreeFile } from './github.ts';
import type { Store, StoredDraft } from './store.ts';

type Deps = Readonly<{ github: GitHub; store: Store; now: () => Date; wait: (ms: number) => Promise<void> }>;

const DIRS = ['posts', 'reports', 'resume'].map((collection) => `${CONTENT_ROOT}/${collection}`);
/** CMS が自分で作ったブランチ。merge したら消してよい */
const OWN_BRANCH = /^cms\//;
export const UPLOAD_PATH = '/images/uploads/';

const toPullRequest = ({ number, title, branch, url }: PullDetail) => ({ number, title, branch, url });

export const listArticles = async (
  { github, store }: Pick<Deps, 'github' | 'store'>,
  branch: string | null,
): Promise<ArticleSummary[]> => {
  const files = (await github.listFiles(branch ?? 'main', DIRS)).filter(({ path }) => collectionOf(path) !== undefined);
  const cached = store.frontmatters();
  const missing = [...new Set(files.map(({ oid }) => oid))].filter((oid) => !cached.has(oid));
  for (let i = 0; i < missing.length; i += 40) {
    for (const [oid, text] of await github.readBlobs(missing.slice(i, i + 40))) {
      const { frontmatter } = splitSource(text);
      store.saveFrontmatter(oid, frontmatter);
      cached.set(oid, frontmatter);
    }
  }
  const pull = branch === null ? null : await github.findPull(branch);
  const changed = new Set(pull === null ? [] : await github.changedFiles(pull.number));
  return files.map(({ path, oid }) => ({ path, frontmatter: cached.get(oid) ?? '', changed: changed.has(path) }));
};

export const openArticle = async (
  { github }: Pick<Deps, 'github'>,
  path: string,
  branch: string | null,
): Promise<Opened> => {
  const file = await github.file(path, branch ?? 'main');
  if (file === null) throw new CmsError('not_found', '記事が見つかりません');
  return { path, branch, ...file };
};

/** 壊れた記事を入れるとサイト全体のビルドが止まるので、push の前に確かめる */
const validate = (draft: StoredDraft): Readonly<{ path: string; slug: string }> => {
  const { frontmatter, body } = splitSource(draft.source);
  let meta;
  try {
    meta = readMeta(frontmatter);
  } catch {
    throw new CmsError('invalid', '記事の設定（frontmatter）を YAML として読めません');
  }
  const problems = validateMeta(draft.collection, meta);
  if (problems.length > 0) throw new CmsError('invalid', problems.join('\n'));
  try {
    parseMdx(body);
  } catch (error) {
    throw new CmsError('invalid', `本文を MDX として読めません: ${error instanceof Error ? error.message : ''}`);
  }
  const slug = meta.slug ?? draft.collection;
  return { path: draft.path ?? pathForSlug(draft.collection, slug), slug };
};

const usedImages = (draft: StoredDraft, store: Store): TreeFile[] =>
  [...new Set(draft.source.match(/\/images\/uploads\/[0-9a-f]{16}\.(?:webp|png|jpg|gif)/g) ?? [])].flatMap((path) => {
    const image = store.image(path.slice(UPLOAD_PATH.length));
    return image ? [{ path: `${IMAGE_ROOT}${path}`, bytes: image.bytes }] : [];
  });

const branchFor = (draft: StoredDraft, path: string): string =>
  `cms/${(path.split('/').at(-1) ?? '').replace(/\.mdx$/, '')}-${draft.id.slice(0, 6)}`;

/** 下書きの push 先のブランチが今もあれば、その先頭を返す。merge 済み・削除済みなら null */
const liveHead = async (github: GitHub, draft: StoredDraft): Promise<string | null> => {
  if (draft.branch === null) return null;
  const head = await github.head(draft.branch);
  if (head === null) return null;
  // CMS のブランチが merge・close 済みで残っているときは、そこへ積み増しても公開されない
  if (OWN_BRANCH.test(draft.branch) && draft.pushedRev !== null && (await github.findPull(draft.branch)) === null) {
    return null;
  }
  return head;
};

export const pushDraft = async (
  { github, store }: Deps,
  input: Readonly<{ draft: StoredDraft; overwrite: boolean }>,
): Promise<Readonly<{ draft: StoredDraft; pull: PullDetail }>> => {
  const { path, slug } = validate(input.draft);
  let draft = input.draft;

  const live = await liveHead(github, draft);
  const parent = live ?? await github.head('main');
  if (parent === null) throw new CmsError('github', 'main ブランチが見つかりません');

  const current = await github.file(path, parent);
  if (!input.overwrite && (current?.sha ?? null) !== draft.baseSha) {
    throw new CmsError(
      'conflict',
      draft.baseSha === null
        ? '同じ URL の記事がすでにあります'
        : '開いたあとに、この記事が別の場所で変更されています',
    );
  }
  if (live === null && current?.source === draft.source) {
    throw new CmsError('invalid', '公開中の記事から変更がありません');
  }
  if (draft.path === null) {
    const others = await listArticles({ github, store }, live === null ? null : draft.branch);
    if (others.some((article) => article.path !== path && readMeta(article.frontmatter).slug === slug)) {
      throw new CmsError('conflict', '同じ URL の記事がすでにあります');
    }
  }

  const branch = live !== null && draft.branch !== null ? draft.branch : await freeBranch(github, branchFor(draft, path));
  let headSha = live;
  if (current?.source !== draft.source) {
    headSha = await github.commit({
      branch,
      create: live === null,
      parent,
      message: `content(kosui-me): ${current === null ? '記事を追加する' : '記事を更新する'}（${slug}）`,
      files: [{ path, content: draft.source }, ...usedImages(draft, store)],
    });
  }
  const pushed = await github.file(path, headSha ?? branch);
  // push している間に保存された編集を消さないよう、読み直してから更新する
  draft = {
    ...(store.draft(draft.id) ?? draft),
    path,
    branch,
    baseSha: pushed?.sha ?? null,
    pushedRev: draft.rev,
  };
  store.saveDraft(draft);

  const pull = await github.findPull(branch) ?? await github.createPull({
    branch,
    title: `content(kosui-me): ${current === null ? '記事を追加する' : '記事を更新する'}（${slug}）`,
    body: `CMS から作成しました。\n\n- ファイル: \`${path}\`\n- URL: \`${sitePath(draft.collection, slug)}\``,
  });
  return { draft, pull: { ...pull, headSha: headSha ?? pull.headSha } };
};

const freeBranch = async (github: GitHub, base: string): Promise<string> => {
  for (let i = 1; i <= 20; i++) {
    const branch = i === 1 ? base : `${base}-${i}`;
    if ((await github.head(branch)) === null) return branch;
  }
  throw new CmsError('github', 'ブランチ名を決められません');
};

/** push してから PR を merge する。main への反映は既存の配備ワークフローに任せる */
export const publishDraft = async (
  deps: Deps,
  input: Readonly<{ draft: StoredDraft; overwrite: boolean }>,
): Promise<PublishResult> => {
  const { github, store, wait } = deps;
  const { draft, pull } = await pushDraft(deps, input);
  const own = OWN_BRANCH.test(pull.branch);
  let sha: string | undefined;
  for (let attempt = 0; sha === undefined; attempt++) {
    try {
      sha = (await github.mergePull(pull.number, { sha: pull.headSha, method: own ? 'squash' : 'merge' })).sha;
    } catch (error) {
      // PR を作った直後は、GitHub が merge できるかを計算し終えていないことがある
      const retryable = error instanceof GitHubError && (error.status === 405 || error.status === 409);
      if (!retryable) throw error;
      if (attempt >= 5) throw new CmsError('not_mergeable', `PR を merge できません: ${error.message}`);
      await wait(1000 * (attempt + 1));
    }
  }
  if (own) await github.deleteBranch(pull.branch).catch(() => null);
  // 公開している間に編集されていれば、続きの下書きとして残す
  if (store.draft(draft.id)?.rev === input.draft.rev) store.deleteDraft(draft.id);
  return { sha, pull: toPullRequest(pull) };
};

export const previewStatus = async ({ github }: Pick<Deps, 'github'>, branch: string): Promise<PreviewStatus> => {
  const pull = await github.findPull(branch);
  if (pull === null) return { pull: null, preview: null };
  const run = await github.runState('preview-kosui-me.yml', pull.headSha);
  const url = await github.previewUrl(pull.number);
  return { pull: { ...toPullRequest(pull), state: pull.state }, preview: { ...run, url } };
};

export const deployStatus = ({ github }: Pick<Deps, 'github'>, sha: string): Promise<DeployStatus> =>
  github.runState('deploy-kosui-me.yml', sha);
