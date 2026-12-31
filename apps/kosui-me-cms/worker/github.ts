import type { PullRequest, RunState } from '../shared/api.ts';
import { CmsError } from './errors.ts';

export class GitHubError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Pull = Readonly<{
  number: number;
  title: string;
  html_url: string;
  state: 'open' | 'closed';
  merged_at: string | null;
  head: Readonly<{ ref: string; sha: string; repo: Readonly<{ full_name: string }> | null }>;
}>;

export type PullDetail = PullRequest & Readonly<{ state: 'open' | 'closed' | 'merged'; headSha: string }>;

export type TreeFile =
  | Readonly<{ path: string; content: string }>
  | Readonly<{ path: string; bytes: Uint8Array }>
  | Readonly<{ path: string; deleted: true }>;

/** 画面に出せるエラーにする。想定していないものは undefined */
export const toCmsError = (error: unknown): CmsError | undefined => {
  if (error instanceof CmsError) return error;
  if (!(error instanceof GitHubError)) return undefined;
  return new CmsError(
    'github',
    error.status === 403 || error.status === 404
      ? `GitHub に拒否されました。GitHub App がリポジトリにインストールされているか確かめてください（${error.message}）`
      : `GitHub でエラーが起きました（${error.message}）`,
  );
};

const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

const fromBase64 = (value: string): string =>
  new TextDecoder().decode(Uint8Array.from(atob(value.replaceAll('\n', '')), (char) => char.charCodeAt(0)));

const toPull = (pull: Pull): PullDetail => ({
  number: pull.number,
  title: pull.title,
  branch: pull.head.ref,
  url: pull.html_url,
  state: pull.merged_at !== null ? 'merged' : pull.state,
  headSha: pull.head.sha,
});

export type GitHub = ReturnType<typeof createGitHub>;

export const createGitHub = (
  config: Readonly<{ apiUrl: string; repository: string; token: string; fetch: typeof fetch }>,
) => {
  const [owner, name] = config.repository.split('/');

  const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const response = await config.fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${config.token}`,
        'user-agent': 'kosui-me-cms',
        'x-github-api-version': '2022-11-28',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.status === 401) {
      throw new CmsError('unauthorized', 'GitHub のログインが切れました。もう一度ログインしてください');
    }
    if (!response.ok) {
      const detail = await response.json<{ message?: string }>().catch(() => ({ message: undefined }));
      throw new GitHubError(response.status, detail.message ?? response.statusText);
    }
    return response.status === 204 ? undefined as T : await response.json<T>();
  };

  const repo = <T>(method: string, path: string, body?: unknown): Promise<T> =>
    request<T>(method, `/repos/${config.repository}${path}`, body);

  const orNull = async <T>(promise: Promise<T>): Promise<T | null> => {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return null;
      throw error;
    }
  };

  const graphql = async <T>(query: string, variables: Record<string, unknown>): Promise<T> => {
    const result = await request<{ data?: T; errors?: readonly { message: string }[] }>('POST', '/graphql', {
      query,
      variables: { owner, name, ...variables },
    });
    if (!result.data || result.errors?.length) {
      throw new GitHubError(502, result.errors?.[0]?.message ?? 'GraphQL の応答が空です');
    }
    return result.data;
  };

  const encodeRef = (branch: string): string => branch.split('/').map(encodeURIComponent).join('/');

  const runState = async (workflow: string, sha: string) => {
    const { workflow_runs: runs } = await repo<
      { workflow_runs: readonly { status: string; conclusion: string | null; html_url: string }[] }
    >('GET', `/actions/workflows/${workflow}/runs?head_sha=${sha}&per_page=1`);
    const run = runs[0];
    const state: RunState = run === undefined
      ? 'waiting'
      : run.status !== 'completed'
      ? 'running'
      : run.conclusion === 'success'
      ? 'success'
      : 'failure';
    return { state, logUrl: run?.html_url ?? null };
  };

  return {
    /** ブランチの先頭のコミット。ブランチがなければ null */
    head: async (branch: string): Promise<string | null> =>
      (await orNull(repo<{ object: { sha: string } }>('GET', `/git/ref/heads/${encodeRef(branch)}`)))?.object.sha
        ?? null,

    file: async (path: string, ref: string): Promise<{ sha: string; source: string } | null> => {
      const file = await orNull(
        repo<{ sha: string; content: string; encoding: string }>(
          'GET',
          `/contents/${path}?ref=${encodeURIComponent(ref)}`,
        ),
      );
      if (file === null) return null;
      if (file.encoding !== 'base64') throw new CmsError('invalid', 'ファイルが大きすぎて開けません');
      return { sha: file.sha, source: fromBase64(file.content) };
    },

    listFiles: async (ref: string, dirs: readonly string[]): Promise<{ path: string; oid: string }[]> => {
      const fields = dirs.map((_, i) =>
        `d${i}: object(expression: $e${i}) { ... on Tree { entries { name oid type } } }`
      );
      const { repository } = await graphql<
        { repository: Record<string, { entries?: { name: string; oid: string; type: string }[] } | null> }
      >(
        `query($owner: String!, $name: String!, ${dirs.map((_, i) => `$e${i}: String!`).join(', ')}) {
          repository(owner: $owner, name: $name) { ${fields.join(' ')} }
        }`,
        Object.fromEntries(dirs.map((dir, i) => [`e${i}`, `${ref}:${dir}`])),
      );
      return dirs.flatMap((dir, i) =>
        (repository[`d${i}`]?.entries ?? [])
          .filter((entry) => entry.type === 'blob')
          .map(({ name: file, oid }) => ({ path: `${dir}/${file}`, oid }))
      );
    },

    readBlobs: async (oids: readonly string[]): Promise<Map<string, string>> => {
      if (oids.length === 0) return new Map();
      const { repository } = await graphql<{ repository: Record<string, { text: string | null } | null> }>(
        `query($owner: String!, $name: String!, ${oids.map((_, i) => `$o${i}: GitObjectID!`).join(', ')}) {
          repository(owner: $owner, name: $name) { ${
          oids.map((_, i) => `b${i}: object(oid: $o${i}) { ... on Blob { text } }`).join(' ')
        } }
        }`,
        Object.fromEntries(oids.map((oid, i) => [`o${i}`, oid])),
      );
      return new Map(oids.map((oid, i) => [oid, repository[`b${i}`]?.text ?? '']));
    },

    /** ファイルをまとめて 1 つのコミットにし、ブランチを進める。create なら新しいブランチを作る */
    commit: async (
      input: Readonly<{ branch: string; create: boolean; parent: string; message: string; files: readonly TreeFile[] }>,
    ): Promise<string> => {
      const parent = await repo<{ tree: { sha: string } }>('GET', `/git/commits/${input.parent}`);
      const entries = [];
      for (const file of input.files) {
        if ('deleted' in file) {
          entries.push({ path: file.path, mode: '100644', type: 'blob', sha: null });
          continue;
        }
        const blob = await repo<{ sha: string }>(
          'POST',
          '/git/blobs',
          'content' in file
            ? { content: file.content, encoding: 'utf-8' }
            : { content: toBase64(file.bytes), encoding: 'base64' },
        );
        entries.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const tree = await repo<{ sha: string }>('POST', '/git/trees', { base_tree: parent.tree.sha, tree: entries });
      const commit = await repo<{ sha: string }>('POST', '/git/commits', {
        message: input.message,
        tree: tree.sha,
        parents: [input.parent],
      });
      if (input.create) {
        await repo('POST', '/git/refs', { ref: `refs/heads/${input.branch}`, sha: commit.sha });
      } else {
        await repo('PATCH', `/git/refs/heads/${encodeRef(input.branch)}`, { sha: commit.sha, force: false });
      }
      return commit.sha;
    },

    deleteBranch: (branch: string) => orNull(repo<void>('DELETE', `/git/refs/heads/${encodeRef(branch)}`)),

    openPulls: async (): Promise<PullDetail[]> =>
      (await repo<Pull[]>('GET', '/pulls?state=open&base=main&sort=updated&direction=desc&per_page=50'))
        // フォークのブランチには push できない
        .filter((pull) => pull.head.repo?.full_name === config.repository)
        .map(toPull),

    pull: async (number: number): Promise<PullDetail> => toPull(await repo<Pull>('GET', `/pulls/${number}`)),

    findPull: async (branch: string): Promise<PullDetail | null> => {
      const [pull] = await repo<Pull[]>(
        'GET',
        `/pulls?state=open&base=main&head=${encodeURIComponent(`${owner}:${branch}`)}&per_page=1`,
      );
      return pull ? toPull(pull) : null;
    },

    createPull: async (input: Readonly<{ branch: string; title: string; body: string }>): Promise<PullDetail> =>
      toPull(
        await repo<Pull>('POST', '/pulls', { base: 'main', head: input.branch, title: input.title, body: input.body }),
      ),

    changedFiles: async (number: number): Promise<string[]> =>
      (await repo<{ filename: string }[]>('GET', `/pulls/${number}/files?per_page=100`)).map((file) => file.filename),

    mergePull: (number: number, input: Readonly<{ sha: string; method: 'squash' | 'merge' }>) =>
      repo<{ sha: string }>('PUT', `/pulls/${number}/merge`, { sha: input.sha, merge_method: input.method }),

    runState,

    /** プレビューのワークフローが PR に書く URL。誰でもコメントできるので、書いた人と URL の形を確かめる */
    previewUrl: async (number: number): Promise<string | null> => {
      const comments = await repo<{ body: string; user: { login: string } | null }[]>(
        'GET',
        `/issues/${number}/comments?per_page=100`,
      );
      const comment = comments.find(({ body, user }) =>
        user?.login === 'github-actions[bot]' && body.includes('<!-- preview-deploy-kosui-me -->')
      );
      return /https:\/\/[a-z0-9-]+\.kosui-me\.pages\.dev(?=[\s|/])/.exec(comment?.body ?? '')?.[0] ?? null;
    },
  };
};
