/**
 * monorepo から公開リポジトリ（iwasa-kosui/iori）へ切り出すファイルを決める。
 *
 * 公開リポジトリは monorepo と同じ配置（apps/iori と packages/*）を保つ。
 * wrangler の設定の相対パス、公開の検査、配備のワークフローを書き換えずに動かすためである。
 * 公開リポジトリにだけ置くファイルは apps/iori/oss/ に雛形として置き、ルートへ写す。
 */

export const OSS_TEMPLATE_DIR = 'apps/iori/oss/';

/** monorepo の追跡ファイルのうち、同じパスのまま公開リポジトリへ写すディレクトリ */
const EXPORTED_DIRECTORIES = [
  'apps/iori/',
  'packages/result/',
  'packages/iori-plugin-api/',
] as const;

/** monorepo のルートにあって、同じパスのまま写すファイル */
const EXPORTED_ROOT_FILES = [
  '.editorconfig',
  '.npmrc',
  'dprint.json',
  'pnpm-lock.yaml',
  '.github/workflows/deploy-iori.yml',
  '.github/workflows/put-iori-bluesky-credential-key.yml',
] as const;

/** 公開リポジトリに必ず置くファイル。雛形が欠けたときに気付くために検査する */
const REQUIRED_OUTPUTS = [
  'LICENSE',
  'README.md',
  'package.json',
  'pnpm-workspace.yaml',
  '.gitignore',
  '.github/workflows/ci.yml',
] as const;

export type OssCopy = Readonly<{ from: string; to: string }>;

export type OssExportPlan =
  | Readonly<{ ok: true; copies: readonly OssCopy[] }>
  | Readonly<{ ok: false; errors: readonly string[] }>;

const isExportedPath = (path: string) =>
  !path.startsWith(OSS_TEMPLATE_DIR)
  && (EXPORTED_DIRECTORIES.some((dir) => path.startsWith(dir))
    || (EXPORTED_ROOT_FILES as readonly string[]).includes(path));

const toCopy = (path: string): OssCopy | undefined => {
  if (path.startsWith(OSS_TEMPLATE_DIR)) {
    return { from: path, to: path.slice(OSS_TEMPLATE_DIR.length) };
  }
  if (isExportedPath(path)) {
    return { from: path, to: path };
  }
  return undefined;
};

/**
 * monorepo の追跡ファイルの一覧から、公開リポジトリへの写し方を決める。
 */
export const planOssExport = (
  { trackedFiles }: { trackedFiles: readonly string[] },
): OssExportPlan => {
  const copies: OssCopy[] = trackedFiles.flatMap((path) => {
    const copy = toCopy(path);
    return copy === undefined ? [] : [copy];
  });
  if (trackedFiles.includes('apps/iori/LICENSE')) {
    copies.push({ from: 'apps/iori/LICENSE', to: 'LICENSE' });
  }

  const sources = new Map<string, string[]>();
  for (const { from, to } of copies) {
    sources.set(to, [...(sources.get(to) ?? []), from]);
  }

  const errors = [
    ...[...sources].filter(([, from]) => from.length > 1).map(([to, from]) =>
      `${to} is written by more than one source: ${from.join(', ')}`
    ),
    ...REQUIRED_OUTPUTS.filter((to) => !sources.has(to)).map((to) => `${to} is missing from the export`),
    ...EXPORTED_ROOT_FILES.filter((path) => !trackedFiles.includes(path)).map((path) =>
      `${path} is not tracked in the monorepo`
    ),
  ];

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, copies: [...copies].sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0)) };
};

const isSameOrInside = (parent: string, child: string) =>
  child === parent || child.startsWith(parent.endsWith('/') ? parent : `${parent}/`);

/**
 * 出力先は、中身を .git 以外すべて消してから書く。
 * monorepo の中や、monorepo を含む場所を指していたら拒否する。
 * パスは呼び出し側で絶対パスに正規化しておく。
 */
export const findOutputDirectoryError = (
  { repositoryRoot, outputDirectory }: { repositoryRoot: string; outputDirectory: string },
): string | undefined =>
  isSameOrInside(repositoryRoot, outputDirectory) || isSameOrInside(outputDirectory, repositoryRoot)
    ? `The output directory must be outside the monorepo: ${outputDirectory}`
    : undefined;
