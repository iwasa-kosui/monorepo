import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { createFakeGitHub } from './fake-github.ts';

const root = join(import.meta.dirname, '../../..');
const files = new Map(
  ['posts', 'reports', 'resume'].flatMap((collection) => {
    const dir = `apps/kosui-me/src/content/${collection}`;
    return readdirSync(join(root, dir)).filter((file) => file.endsWith('.mdx'))
      .map((file): [string, string] => [`${dir}/${file}`, readFileSync(join(root, dir, file), 'utf-8')]);
  }),
);
process.env.CMS_ORIGIN ??= 'http://localhost:8788';
const github = createFakeGitHub({ repository: 'iwasa-kosui/monorepo', ownerId: 24590869, files, runSeconds: 8 });

const branch = 'claude/new-article';
const [path, source] = [...files][0] ?? ['', ''];
github.commit(branch, path, source.replace(/\n---\n/, '\n---\n\nブランチで足した段落\n'));
github.openPull(branch, '記事の下書き');

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const response = await github.handle(
    new Request(`http://127.0.0.1:8799${req.url}`, {
      method: req.method ?? 'GET',
      headers: req.headers as Record<string, string>,
      ...(chunks.length > 0 ? { body: Buffer.concat(chunks) } : {}),
    }),
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(8799, '127.0.0.1', () => console.log('fake GitHub: http://127.0.0.1:8799'));
