import { pluginTablePrefix } from '@iwasa-kosui/iori-plugin-api';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { deploy, findD1DatabaseId, findKvNamespaceId, parseDeployEnvironment, renderDeployConfig } from '../deploy.ts';

const validEnv = {
  CLOUDFLARE_API_TOKEN: 'test-token',
  CLOUDFLARE_ACCOUNT_ID: '00000000000000000000000000000000',
  IORI_WORKER_NAME: 'iori-example',
  ORIGIN: 'https://iori.example.com',
  IORI_D1_DATABASE_NAME: 'iori-db',
  IORI_D1_DATABASE_ID: '00000000-0000-4000-8000-000000000001',
  IORI_KV_NAMESPACE_ID: '00000000000000000000000000000002',
  IORI_R2_BUCKET_NAME: 'iori-uploads',
  IORI_R2_EVENT_ARCHIVE_BUCKET_NAME: 'iori-archive',
  IORI_QUEUE_NAME: 'iori-queue',
  VAPID_SUBJECT: 'mailto:admin@example.com',
  DEFAULT_TIME_ZONE: 'Asia/Tokyo',
};

const environmentOf = (env: Record<string, string | undefined>) => {
  const parsed = parseDeployEnvironment(env);
  if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
  return parsed.value;
};

const errorsOf = (env: Record<string, string | undefined>) => {
  const parsed = parseDeployEnvironment(env);
  return parsed.ok ? [] : parsed.errors;
};

describe('parseDeployEnvironment', () => {
  it('足りない変数をすべて名前で示す', () => {
    const { IORI_WORKER_NAME: _a, IORI_QUEUE_NAME: _b, ...rest } = validEnv;
    const errors = errorsOf({ ...rest, VAPID_SUBJECT: '' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('IORI_WORKER_NAME');
    expect(errors[0]).toContain('IORI_QUEUE_NAME');
    expect(errors[0]).toContain('VAPID_SUBJECT');
  });

  it('CLOUDFLARE_API_TOKEN が無いときは不足として示す', () => {
    const { CLOUDFLARE_API_TOKEN: _token, ...rest } = validEnv;
    expect(errorsOf(rest)[0]).toContain('CLOUDFLARE_API_TOKEN');
  });

  it('KV の ID も title も無ければ失敗し、どちらか一方があれば通る', () => {
    const { IORI_KV_NAMESPACE_ID: _id, ...rest } = validEnv;
    expect(errorsOf(rest)[0]).toContain('IORI_KV_NAMESPACE_ID or IORI_KV_NAMESPACE_TITLE');
    expect(errorsOf({ ...rest, IORI_KV_NAMESPACE_TITLE: 'iori-kv' })).toEqual([]);
  });

  it('DEFAULT_TIME_ZONE が空のときは、時間帯の不正ではなく不足として示す', () => {
    const errors = errorsOf({ ...validEnv, DEFAULT_TIME_ZONE: '' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('DEFAULT_TIME_ZONE');
    expect(errors[0]).toContain('Missing');
  });

  it('IANA の名前として受け付けられない DEFAULT_TIME_ZONE を拒否する', () => {
    expect(errorsOf({ ...validEnv, DEFAULT_TIME_ZONE: 'Mars/Olympus' })).toEqual([
      'DEFAULT_TIME_ZONE must be an IANA time zone name such as Asia/Tokyo.',
    ]);
  });

  it.each(['http://feed.example.com/feed.xml', 'feed.example.com/feed.xml'])(
    'https の URL ではない IORI_INTEREST_FEED_URL %s を拒否する',
    (url) => {
      expect(errorsOf({ ...validEnv, IORI_INTEREST_FEED_URL: url })).toEqual([
        'IORI_INTEREST_FEED_URL must be an https URL.',
      ]);
    },
  );

  it.each([undefined, '', '  '])('IORI_INTEREST_FEED_URL が %j のときは、省略として通す', (value) => {
    expect(errorsOf({ ...validEnv, IORI_INTEREST_FEED_URL: value })).toEqual([]);
  });

  it.each([
    'http://iori.example.com',
    'https://iori.example.com/',
    'https://iori.example.com/path',
    'iori.example.com',
  ])('origin ではない ORIGIN %s を拒否する', (origin) => {
    expect(errorsOf({ ...validEnv, ORIGIN: origin })).toEqual([
      'ORIGIN must be an https origin without a path or a trailing slash.',
    ]);
  });
});

describe('一覧の出力から名前で引く処理', () => {
  const d1 = (...names: string[]) => JSON.stringify(names.map((name, index) => ({ uuid: `uuid-${index}`, name })));
  const kv = (...titles: string[]) => JSON.stringify(titles.map((title, index) => ({ id: `id-${index}`, title })));

  it('名前が1件だけ一致すれば ID を返す', () => {
    expect(findD1DatabaseId(d1('other', 'iori-db'), 'iori-db')).toEqual({ ok: true, id: 'uuid-1' });
    expect(findKvNamespaceId(kv('other', 'iori-kv'), 'iori-kv')).toEqual({ ok: true, id: 'id-1' });
  });

  it('0件か2件以上のときは失敗する', () => {
    expect(findD1DatabaseId(d1('other'), 'iori-db').ok).toBe(false);
    expect(findD1DatabaseId(d1('iori-db', 'iori-db'), 'iori-db').ok).toBe(false);
    expect(findKvNamespaceId(kv(), 'iori-kv').ok).toBe(false);
    expect(findKvNamespaceId(kv('iori-kv', 'iori-kv'), 'iori-kv').ok).toBe(false);
  });

  it('JSON ではない出力と配列ではない出力は失敗する', () => {
    expect(findD1DatabaseId('not json', 'iori-db').ok).toBe(false);
    expect(findKvNamespaceId('{}', 'iori-kv').ok).toBe(false);
  });
});

describe('renderDeployConfig', () => {
  const template = readFileSync(new URL('../../workers/iori/wrangler.deploy.template.jsonc', import.meta.url), 'utf8');
  const ids = { d1DatabaseId: 'd1-id', kvNamespaceId: 'kv-id' };
  const render = (env: Record<string, string | undefined>, d1Migrations?: { dir: string; table: string }) =>
    renderDeployConfig({
      template,
      environment: environmentOf(env),
      ids,
      baseDirectory: '/app/workers/iori',
      d1Migrations,
    });

  it('受け入れ段階の変数を持たず、入力の値を描画する', () => {
    const config = render(validEnv);
    expect(config.vars).not.toHaveProperty('IORI_ADMISSION_MODE');
    expect(config.vars).not.toHaveProperty('IORI_ADMISSION_IDENTITY');
    expect(config.vars.ORIGIN).toBe('https://iori.example.com');
    expect(JSON.stringify(config)).not.toMatch(/__[A-Z0-9_]+__/);
    expect(config.routes).toBeUndefined();
  });

  it('相対パスを、描画先ではなくテンプレートの置き場所から解決した絶対パスにする', () => {
    const config = render(validEnv, { dir: '/plugins', table: 'plugin_d1_migrations' });
    expect(config.main).toBe('/app/src/worker.ts');
    expect(config.assets?.directory).toBe('/app/dist');
    expect(config.alias?.undici).toBe('/app/workers/iori/empty-module.mjs');
    expect(config.d1_databases[0]).toMatchObject({
      database_id: 'd1-id',
      migrations_dir: '/plugins',
      migrations_table: 'plugin_d1_migrations',
    });
  });

  it('IORI_INTEREST_FEED_URL は、あれば Worker の変数に描画し、無ければ空文字にする', () => {
    expect(render({ ...validEnv, IORI_INTEREST_FEED_URL: ' https://feed.example.com/feed.xml ' }).vars)
      .toMatchObject({ IORI_INTEREST_FEED_URL: 'https://feed.example.com/feed.xml' });
    expect(render(validEnv).vars).toMatchObject({ IORI_INTEREST_FEED_URL: '' });
  });

  it('IORI_QUEUE_CONSUMER が false のときだけ consumer を書かない', () => {
    expect(render({ ...validEnv, IORI_QUEUE_CONSUMER: 'false' }).queues.consumers).toBeUndefined();
    expect(render(validEnv).queues.consumers).toHaveLength(1);
    expect(render({ ...validEnv, IORI_QUEUE_CONSUMER: 'true' }).queues.consumers?.[0]?.queue).toBe('iori-queue');
  });

  it('IORI_DLQ_NAME があるときだけ dead_letter_queue を書く', () => {
    expect(render(validEnv).queues.consumers?.[0]).not.toHaveProperty('dead_letter_queue');
    expect(render({ ...validEnv, IORI_DLQ_NAME: 'iori-dlq' }).queues.consumers?.[0]?.dead_letter_queue).toBe(
      'iori-dlq',
    );
  });
});

describe('deploy', () => {
  let root: string;
  let calls: string[][];

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'iori-deploy-test-'));
    calls = [];
    fetchCalls = [];
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const subcommand = (args: readonly string[]) => args.slice(0, args[0] === 'kv' ? 3 : 2).join(' ');

  const existing = { queues: ['iori-queue'], workers: ['iori-example'] };

  const answerLookup = (args: readonly string[], found = existing) => {
    if (args[0] === 'queues') {
      return found.queues.includes(args[2] ?? '')
        ? { status: 0, stdout: `Queue Name: ${args[2]}\nQueue ID: q-1\n` }
        : { status: 1, stdout: '' };
    }
    if (args[0] === 'deployments') {
      return found.workers.includes(args[3] ?? '')
        ? { status: 0, stdout: '[{"id":"deployment-1"}]' }
        : { status: 1, stdout: '' };
    }
    return undefined;
  };

  type FetchCall = { url: string; authorization: string };
  let fetchCalls: FetchCall[];

  const fakeFetch =
    (outcomes: Record<string, number | Error> = {}) => (url: string, init: { headers: { Authorization: string } }) => {
      fetchCalls.push({ url, authorization: init.headers.Authorization });
      const outcome = outcomes[decodeURIComponent(url.split('/').at(-1) ?? '')] ?? 200;
      if (outcome instanceof Error) return Promise.reject(outcome);
      return Promise.resolve({ status: outcome, json: () => Promise.resolve({ success: outcome === 200 }) });
    };

  const options = (
    failing: string | undefined,
    plugins: readonly { id: string; migrations?: string }[] = [],
    env: Record<string, string | undefined> = validEnv,
  ) => ({
    env,
    outputDirectory: join(root, 'out'),
    pluginMigrationsDirectory: join(root, 'plugin-migrations'),
    loadPlugins: () => Promise.resolve(plugins),
    fetchImpl: fakeFetch(),
    run: (args: readonly string[]) => {
      calls.push([...args]);
      if (failing !== undefined && subcommand(args) === failing) return { status: 1, stdout: '' };
      return answerLookup(args) ?? { status: 0, stdout: '[{"success":true,"results":[]}]' };
    },
  });

  const writePlugin = () => {
    const directory = join(root, 'plugin-sql');
    mkdirSync(directory);
    writeFileSync(
      join(directory, '0001_create.sql'),
      `CREATE TABLE ${pluginTablePrefix('sample')}items (id TEXT PRIMARY KEY);`,
    );
    return [{ id: 'sample', migrations: directory }];
  };

  it('必須の変数が足りないときは、wrangler を呼ばずに失敗する', async () => {
    await expect(deploy(options(undefined, [], { ...validEnv, IORI_WORKER_NAME: '' }))).rejects.toThrow(
      'IORI_WORKER_NAME',
    );
    expect(calls).toEqual([]);
  });

  it('ID を直接渡したときは一覧を引かず、migration の後に最後に deploy する', async () => {
    await deploy(options(undefined, writePlugin()));
    const subcommands = calls.map(subcommand);
    expect(subcommands).not.toContain('d1 list');
    expect(subcommands).not.toContain('kv namespace list');
    expect(subcommands.at(-1)).toBe('deploy --config');
    expect(subcommands.filter((name) => name === 'd1 migrations')).toHaveLength(2);
    expect(subcommands.lastIndexOf('d1 migrations')).toBeLessThan(subcommands.length - 1);
  });

  it('ID が無いときは一覧から引いた ID で設定を描画する', async () => {
    const { IORI_D1_DATABASE_ID: _d1, IORI_KV_NAMESPACE_ID: _kv, ...rest } = validEnv;
    const env = { ...rest, IORI_KV_NAMESPACE_TITLE: 'iori-kv' };
    await deploy({
      ...options(undefined, [], env),
      run: (args) => {
        calls.push([...args]);
        const looked = answerLookup(args);
        if (looked !== undefined) return looked;
        if (args[0] === 'd1' && args[1] === 'list') {
          return { status: 0, stdout: '[{"uuid":"d1-found","name":"iori-db"}]' };
        }
        if (args[0] === 'kv') return { status: 0, stdout: '[{"id":"kv-found","title":"iori-kv"}]' };
        return { status: 0, stdout: '[{"success":true,"results":[]}]' };
      },
    });
    const config = JSON.parse(readFileSync(join(root, 'out', 'wrangler.deploy.jsonc'), 'utf8'));
    expect(config.d1_databases[0].database_id).toBe('d1-found');
    expect(config.kv_namespaces[0].id).toBe('kv-found');
  });

  it('本体の migration が失敗したら deploy を呼ばない', async () => {
    await expect(deploy(options('d1 migrations'))).rejects.toThrow('D1 migration failed');
    expect(calls.map(subcommand)).not.toContain('deploy --config');
  });

  it('プラグインの migration が失敗したら deploy を呼ばない', async () => {
    let applied = 0;
    const base = options(undefined, writePlugin());
    await expect(deploy({
      ...base,
      run: (args) => {
        calls.push([...args]);
        if (subcommand(args) === 'd1 migrations' && ++applied === 2) return { status: 1, stdout: '' };
        return answerLookup(args) ?? { status: 0, stdout: '[{"success":true,"results":[]}]' };
      },
    })).rejects.toThrow('Plugin D1 migration failed');
    expect(calls.map(subcommand)).not.toContain('deploy --config');
  });

  it('既存の表が初期 migration と食い違うときは、migration も deploy も呼ばない', async () => {
    await expect(deploy({
      ...options(undefined),
      run: (args) => {
        calls.push([...args]);
        return answerLookup(args)
          ?? { status: 0, stdout: '[{"success":true,"results":[{"name":"d1_migrations"}]}]' };
      },
    })).rejects.toThrow('baseline mismatch');
    expect(calls.map(subcommand)).not.toContain('d1 migrations');
    expect(calls.map(subcommand)).not.toContain('deploy --config');
  });

  const expectNothingChanged = () => {
    const subcommands = calls.map(subcommand);
    expect(subcommands).not.toContain('d1 migrations');
    expect(subcommands).not.toContain('d1 execute');
    expect(subcommands).not.toContain('deploy --config');
  };

  it('R2 バケットが無いときは、無い名前を示して migration も deploy も呼ばない', async () => {
    await expect(deploy({ ...options(undefined), fetchImpl: fakeFetch({ 'iori-archive': 404 }) })).rejects.toThrow(
      'R2 bucket "iori-archive"',
    );
    expectNothingChanged();
  });

  it.each([401, 403, 500])(
    'R2 バケットの確認が HTTP %i で終わったときは、存在しないとは言わずに確認できなかったと示して失敗する',
    async (status) => {
      const failure = deploy({ ...options(undefined), fetchImpl: fakeFetch({ 'iori-uploads': status }) });
      await expect(failure).rejects.toThrow(`R2 bucket "iori-uploads" (HTTP ${status})`);
      await expect(failure).rejects.toThrow('could not be checked');
      await expect(failure).rejects.not.toThrow('do not exist');
      expectNothingChanged();
    },
  );

  it('R2 バケットの確認で通信に失敗したときは、確認できなかったと示して失敗する', async () => {
    await expect(deploy({ ...options(undefined), fetchImpl: fakeFetch({ 'iori-uploads': new Error('network down') }) }))
      .rejects.toThrow('network down');
    expectNothingChanged();
  });

  it('R2 バケットの確認に、API トークンとアカウント ID と名前を使う', async () => {
    await deploy(options(undefined));
    expect(fetchCalls).toEqual([
      {
        url: `https://api.cloudflare.com/client/v4/accounts/${validEnv.CLOUDFLARE_ACCOUNT_ID}/r2/buckets/iori-uploads`,
        authorization: 'Bearer test-token',
      },
      {
        url: `https://api.cloudflare.com/client/v4/accounts/${validEnv.CLOUDFLARE_ACCOUNT_ID}/r2/buckets/iori-archive`,
        authorization: 'Bearer test-token',
      },
    ]);
  });

  it('Queue が無いときは、無い名前を示して migration も deploy も呼ばない', async () => {
    const base = options(undefined);
    await expect(deploy({
      ...base,
      run: (args) => answerLookup(args, { ...existing, queues: [] }) ?? base.run(args),
    })).rejects.toThrow('Queue "iori-queue"');
    expectNothingChanged();
  });

  it('IORI_DLQ_NAME があるときは、その Queue の存在も確かめる', async () => {
    await expect(deploy(options(undefined, [], { ...validEnv, IORI_DLQ_NAME: 'iori-dlq' }))).rejects.toThrow(
      'Queue "iori-dlq"',
    );
    expectNothingChanged();
  });

  it('IORI_REQUIRE_EXISTING_WORKER が true で Worker が無いときは、migration も deploy も呼ばない', async () => {
    await expect(
      deploy(
        options(undefined, [], { ...validEnv, IORI_REQUIRE_EXISTING_WORKER: 'true', IORI_WORKER_NAME: 'iori-missing' }),
      ),
    )
      .rejects.toThrow('"iori-missing"');
    expect(calls.map(subcommand)).toContain('deployments list');
    expectNothingChanged();
  });

  it('IORI_REQUIRE_EXISTING_WORKER が true で Worker があれば deploy まで進む', async () => {
    await deploy(options(undefined, [], { ...validEnv, IORI_REQUIRE_EXISTING_WORKER: 'true' }));
    expect(calls.find((args) => args[0] === 'deployments')).toEqual([
      'deployments',
      'list',
      '--name',
      'iori-example',
      '--json',
    ]);
    expect(calls.map(subcommand).at(-1)).toBe('deploy --config');
  });

  it.each([undefined, 'false', ''])(
    'IORI_REQUIRE_EXISTING_WORKER が %j のときは Worker を確かめない',
    async (value) => {
      await deploy(
        options(undefined, [], { ...validEnv, IORI_REQUIRE_EXISTING_WORKER: value, IORI_WORKER_NAME: 'iori-new' }),
      );
      expect(calls.map(subcommand)).not.toContain('deployments list');
      expect(calls.map(subcommand).at(-1)).toBe('deploy --config');
    },
  );

  it('wrangler deploy に、リソースの自動作成を止める引数を渡す', async () => {
    await deploy(options(undefined));
    const deployCall = calls.find((args) => args[0] === 'deploy');
    expect(deployCall).toContain('--experimental-provision=false');
    expect(deployCall).toContain('--experimental-auto-create=false');
  });
});
