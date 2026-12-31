import { createHash, randomBytes } from 'node:crypto';

type Files = ReadonlyMap<string, Buffer>;
type Commit = Readonly<{ sha: string; tree: string; parents: readonly string[]; message: string }>;
type Pull = {
  number: number;
  title: string;
  body: string;
  branch: string;
  state: 'open' | 'closed';
  mergedAt: string | null;
};

const blobSha = (content: Buffer): string =>
  createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
const randomSha = (): string => randomBytes(20).toString('hex');

/** テストと手元の確認で使う、GitHub の代わり。CMS が呼ぶ API だけを、メモリの上で再現する */
export const createFakeGitHub = (
  options: Readonly<{ repository: string; ownerId: number; files: ReadonlyMap<string, string>; runSeconds?: number }>,
) => {
  const blobs = new Map<string, Buffer>();
  const trees = new Map<string, Files>();
  const commits = new Map<string, Commit>();
  const refs = new Map<string, string>();
  const pulls: Pull[] = [];
  const runs = new Map<string, number>();
  const calls: string[] = [];
  let mergeFailures = 0;

  const addTree = (files: Files): string => {
    const sha = randomSha();
    trees.set(sha, files);
    for (const content of files.values()) blobs.set(blobSha(content), content);
    return sha;
  };
  const addCommit = (tree: string, parents: readonly string[], message: string): string => {
    const sha = randomSha();
    commits.set(sha, { sha, tree, parents, message });
    return sha;
  };
  const filesAt = (ref: string): Files | undefined => {
    const commit = commits.get(refs.get(ref) ?? ref);
    return commit && trees.get(commit.tree);
  };
  refs.set('main', addCommit(addTree(new Map([...options.files].map(([p, c]) => [p, Buffer.from(c)]))), [], 'init'));

  const pullJson = (pull: Pull) => ({
    number: pull.number,
    title: pull.title,
    html_url: `https://github.com/${options.repository}/pull/${pull.number}`,
    state: pull.state,
    merged_at: pull.mergedAt,
    head: { ref: pull.branch, sha: refs.get(pull.branch) ?? '', repo: { full_name: options.repository } },
  });

  const json = (body: unknown, status = 200): Response => Response.json(body, { status });
  const notFound = (): Response => json({ message: 'Not Found' }, 404);

  const repoRoute = async (
    method: string,
    path: string,
    query: URLSearchParams,
    request: Request,
  ): Promise<Response> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = async (): Promise<any> => await request.json();
    let match: RegExpExecArray | null;

    if ((match = /^\/git\/refs?\/heads\/(.+)$/.exec(path))) {
      const branch = decodeURIComponent(match[1] ?? '');
      if (!refs.has(branch)) return notFound();
      if (method === 'DELETE') {
        refs.delete(branch);
        return new Response(null, { status: 204 });
      }
      if (method === 'PATCH') {
        const { sha } = await body();
        if (!commits.get(sha)?.parents.includes(refs.get(branch) ?? '')) {
          return json({ message: 'Update is not a fast forward' }, 422);
        }
        refs.set(branch, sha);
        runs.set(sha, Date.now());
      }
      return json({ object: { sha: refs.get(branch) } });
    }
    if (method === 'POST' && path === '/git/refs') {
      const { ref, sha } = await body();
      const branch = ref.replace('refs/heads/', '');
      if (refs.has(branch)) return json({ message: 'Reference already exists' }, 422);
      refs.set(branch, sha);
      runs.set(sha, Date.now());
      return json({}, 201);
    }
    if (method === 'POST' && path === '/git/blobs') {
      const { content, encoding } = await body();
      const bytes = Buffer.from(content, encoding === 'base64' ? 'base64' : 'utf-8');
      blobs.set(blobSha(bytes), bytes);
      return json({ sha: blobSha(bytes) }, 201);
    }
    if (method === 'POST' && path === '/git/trees') {
      const { base_tree: base, tree } = await body();
      const files = new Map(trees.get(base));
      for (const entry of tree) {
        if (entry.sha === null) files.delete(entry.path);
        else files.set(entry.path, blobs.get(entry.sha) ?? Buffer.alloc(0));
      }
      return json({ sha: addTree(files) }, 201);
    }
    if (method === 'POST' && path === '/git/commits') {
      const { message, tree, parents } = await body();
      return json({ sha: addCommit(tree, parents, message) }, 201);
    }
    if ((match = /^\/git\/commits\/(\w+)$/.exec(path))) {
      const commit = commits.get(match[1] ?? '');
      return commit ? json({ tree: { sha: commit.tree } }) : notFound();
    }
    if ((match = /^\/contents\/(.+)$/.exec(path))) {
      const content = filesAt(query.get('ref') ?? 'main')?.get(match[1] ?? '');
      return content
        ? json({ sha: blobSha(content), content: content.toString('base64'), encoding: 'base64' })
        : notFound();
    }
    if (method === 'GET' && path === '/pulls') {
      const head = query.get('head')?.split(':')[1];
      return json(pulls.filter((p) => p.state === 'open' && (head === undefined || p.branch === head)).map(pullJson));
    }
    if (method === 'POST' && path === '/pulls') {
      const { title, head, body: text } = await body();
      const pull: Pull = {
        number: 1200 + pulls.length,
        title,
        body: text,
        branch: head,
        state: 'open',
        mergedAt: null,
      };
      pulls.push(pull);
      return json(pullJson(pull), 201);
    }
    if ((match = /^\/(?:pulls|issues)\/(\d+)(\/\w+)?$/.exec(path))) {
      const pull = pulls.find((p) => p.number === Number(match?.[1]));
      if (!pull) return notFound();
      if (match[2] === '/files') {
        const main = filesAt('main');
        return json(
          [...filesAt(pull.branch) ?? []].filter(([p, c]) => !main?.get(p)?.equals(c)).map(([filename]) => ({
            filename,
          })),
        );
      }
      if (match[2] === '/comments') {
        const alias = pull.branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
        const preview = `<!-- preview-deploy-kosui-me -->\n| kosui-me | https://${alias}.kosui-me.pages.dev |`;
        return json([
          { user: { login: 'someone' }, body: preview.replace(alias, 'evil') },
          { user: { login: 'github-actions[bot]' }, body: preview },
        ]);
      }
      if (match[2] === '/merge') {
        if (mergeFailures > 0) {
          mergeFailures--;
          return json({ message: 'Pull Request is not mergeable' }, 405);
        }
        const { sha } = await body();
        if (sha !== refs.get(pull.branch)) return json({ message: 'Head branch was modified' }, 409);
        const merged = addCommit(commits.get(sha)?.tree ?? '', [refs.get('main') ?? ''], pull.title);
        refs.set('main', merged);
        runs.set(merged, Date.now());
        pull.state = 'closed';
        pull.mergedAt = new Date().toISOString();
        return json({ sha: merged });
      }
      return json(pullJson(pull));
    }
    if (/^\/actions\/workflows\/[\w.-]+\/runs$/.test(path)) {
      const started = runs.get(query.get('head_sha') ?? '');
      const done = started !== undefined && Date.now() - started >= (options.runSeconds ?? 0) * 1000;
      return json({
        workflow_runs: started === undefined ? [] : [{
          status: done ? 'completed' : 'in_progress',
          conclusion: done ? 'success' : null,
          html_url: `https://github.com/${options.repository}/actions`,
        }],
      });
    }
    return notFound();
  };

  const graphql = async (request: Request): Promise<Response> => {
    const { query, variables } = await request.json() as { query: string; variables: Record<string, string> };
    const repository: Record<string, unknown> = {};
    for (const [, alias, kind, name] of query.matchAll(/(\w+): object\((expression|oid): \$(\w+)\)/g)) {
      const value = variables[name ?? ''] ?? '';
      if (kind === 'oid') {
        repository[alias ?? ''] = { text: blobs.get(value)?.toString('utf-8') ?? null };
        continue;
      }
      const at = value.indexOf(':');
      const dir = `${value.slice(at + 1)}/`;
      repository[alias ?? ''] = {
        entries: [...filesAt(value.slice(0, at)) ?? []]
          .filter(([p]) => p.startsWith(dir) && !p.slice(dir.length).includes('/'))
          .map(([p, content]) => ({ name: p.slice(dir.length), oid: blobSha(content), type: 'blob' })),
      };
    }
    return json({ data: { repository } });
  };

  const handle = async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    calls.push(`${request.method} ${url.pathname}`);
    if (url.pathname === '/settings/apps/new') {
      const manifest = JSON.parse(String((await request.formData()).get('manifest')));
      return Response.redirect(
        `${manifest.redirect_url}?code=manifest-code&state=${url.searchParams.get('state')}`,
        302,
      );
    }
    if (url.pathname.startsWith('/apps/')) return Response.redirect(`${process.env.CMS_ORIGIN}/auth/login`, 302);
    if (url.pathname === '/login/oauth/authorize') {
      const query = url.searchParams;
      return Response.redirect(`${query.get('redirect_uri')}?code=oauth-code&state=${query.get('state')}`, 302);
    }
    if (url.pathname === '/login/oauth/access_token') {
      return json({ access_token: 'token', expires_in: 28_800, refresh_token: 'refresh' });
    }
    const path = url.pathname.replace(/^\/api/, '');
    if (path.startsWith('/app-manifests/')) {
      return json(
        { slug: 'kosui-me-cms', client_id: 'id', client_secret: 'secret', owner: { id: options.ownerId } },
        201,
      );
    }
    if (request.headers.get('authorization') !== 'Bearer token') return json({ message: 'Bad credentials' }, 401);
    if (path === '/user') return json({ id: options.ownerId, login: options.repository.split('/')[0] });
    if (path === '/graphql') return graphql(request);
    const prefix = `/repos/${options.repository}`;
    return path.startsWith(prefix)
      ? repoRoute(request.method, path.slice(prefix.length), url.searchParams, request)
      : notFound();
  };

  return {
    handle,
    calls,
    pulls,
    branches: () => [...refs.keys()],
    read: (path: string, ref = 'main') => filesAt(ref)?.get(path)?.toString('utf-8'),
    /** CMS を通さずに、ブランチへコミットする */
    commit: (branch: string, path: string, content: string, base = 'main') => {
      const parent = refs.get(branch) ?? refs.get(base) ?? '';
      const files = new Map(filesAt(parent));
      files.set(path, Buffer.from(content));
      refs.set(branch, addCommit(addTree(files), [parent], 'external'));
    },
    openPull: (branch: string, title: string) =>
      pulls.push({ number: 1200 + pulls.length, title, body: '', branch, state: 'open', mergedAt: null }),
    failMerges: (count: number) => void (mergeFailures = count),
    messages: () => [...commits.values()].map(({ message }) => message),
  };
};
