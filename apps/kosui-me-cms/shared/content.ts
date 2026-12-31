import { parse, parseDocument, Scalar, visit } from 'yaml';
import { z } from 'zod';

export const CONTENT_ROOT = 'apps/kosui-me/src/content';
export const IMAGE_ROOT = 'apps/kosui-me/public';

export const CollectionSchema = z.enum(['posts', 'reports', 'resume']);
export type Collection = z.infer<typeof CollectionSchema>;

export const THEMES = [
  { value: 'typescript', label: 'TypeScript' },
  { value: 'architecture', label: 'アーキテクチャ' },
  { value: 'sre', label: 'SRE・運用' },
  { value: 'team', label: 'チーム開発' },
] as const;

/** CMS が書き換えてよいのは記事のファイルだけにする */
const CONTENT_PATH = /^apps\/kosui-me\/src\/content\/(posts|reports|resume)\/([\w][\w.-]*)\.mdx$/;

export const ContentPathSchema = z.string().regex(CONTENT_PATH, '記事のファイルではありません');

export const collectionOf = (path: string): Collection | undefined =>
  CONTENT_PATH.exec(path)?.[1] as Collection | undefined;

const SLUG = /^[\w-]+(?:\/[\w-]+)*$/;

/** 新しい記事のファイル名は slug から決める（posts/2026/01/02/foo → 2026-01-02-foo.mdx） */
export const pathForSlug = (collection: Collection, slug: string): string =>
  `${CONTENT_ROOT}/${collection}/${slug.replace(/^posts\//, '').replaceAll('/', '-')}.mdx`;

export const slugFor = (collection: Collection, date: string, name: string): string =>
  `${collection === 'posts' ? 'posts/' : ''}${date.slice(0, 10).replaceAll('-', '/')}/${name}`;

/** サイト上のパス */
export const sitePath = (collection: Collection, slug: string): string =>
  collection === 'resume' ? '/resume' : collection === 'reports' ? `/reports/${slug}` : `/${slug}`;

const isDate = (value: string): boolean => !Number.isNaN(new Date(value).getTime());

// apps/kosui-me/src/content.config.ts のスキーマより厳しくして、公開前に気付けるようにする
const ArticleSchema = z.object({
  title: z.string().trim().min(1, 'タイトルを入力してください'),
  ogTitle: z.string().optional(),
  date: z.string().refine(isDate, '公開日時が正しくありません'),
  updatedDate: z.string().refine((v) => v === '' || isDate(v), '更新日時が正しくありません').optional(),
  slug: z.string().regex(SLUG, 'URL の末尾は半角英数字とハイフンで入力してください'),
  description: z.string().optional(),
  themes: z.array(z.string()).optional(),
  related: z.array(z.string()).optional(),
  image: z.string().optional(),
  private: z.boolean().optional(),
  draft: z.boolean().optional(),
});

const PostSchema = ArticleSchema.extend({
  slug: ArticleSchema.shape.slug.refine((v) => v.startsWith('posts/'), 'slug は posts/ で始めてください'),
  themes: z.array(z.enum(['typescript', 'architecture', 'sre', 'team'])).optional(),
});

const ResumeSchema = z.object({
  title: z.string().trim().min(1, 'タイトルを入力してください'),
  description: z.string().optional(),
});

export const validateMeta = (collection: Collection, meta: unknown): string[] => {
  const schema = collection === 'posts' ? PostSchema : collection === 'reports' ? ArticleSchema : ResumeSchema;
  const result = schema.safeParse(meta);
  return result.success ? [] : [...new Set(result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`))];
};

export type Meta = Readonly<{
  title?: string;
  ogTitle?: string;
  date?: string;
  updatedDate?: string;
  slug?: string;
  description?: string;
  themes?: readonly string[];
  related?: readonly string[];
  image?: string;
  private?: boolean;
  draft?: boolean;
}>;

export type Source = Readonly<{ frontmatter: string; body: string }>;

/** ファイルを frontmatter（区切り線の間の YAML）と本文に分ける。つなぎ直すと元に戻る */
export const splitSource = (source: string): Source => {
  const match = /^---\r?\n([\s\S]*?\r?\n)?---(?:\r?\n|$)/.exec(source);
  if (!match) return { frontmatter: '', body: source };
  return { frontmatter: match[1] ?? '', body: source.slice(match[0].length) };
};

export const joinSource = ({ frontmatter, body }: Source): string => `---\n${frontmatter}---\n${body}`;

export const readMeta = (frontmatter: string): Meta => {
  const data: unknown = parse(frontmatter);
  return typeof data === 'object' && data !== null ? data as Meta : {};
};

/** 変わった項目だけを書き換え、ほかの行の書き方は変えない。undefined を渡した項目は消す */
export const updateFrontmatter = (
  frontmatter: string,
  changes: { readonly [K in keyof Meta]?: Meta[K] | undefined },
): string => {
  const current = readMeta(frontmatter);
  const changed = Object.entries(changes).filter(
    ([key, value]) => JSON.stringify(current[key as keyof Meta]) !== JSON.stringify(value),
  );
  if (changed.length === 0) return frontmatter;
  const doc = parseDocument(frontmatter === '' ? '{}' : frontmatter);
  if (frontmatter === '') doc.contents = doc.createNode({}) as typeof doc.contents;
  for (const [key, value] of changed) {
    if (value === undefined) {
      doc.delete(key);
      continue;
    }
    const node = doc.createNode(value);
    visit(node, {
      Scalar: (_, scalar) => {
        if (typeof scalar.value === 'string') scalar.type = Scalar.QUOTE_DOUBLE;
      },
    });
    if (key === 'themes') (node as { flow?: boolean }).flow = true;
    doc.set(key, node);
  }
  return doc.toString({ lineWidth: 0, flowCollectionPadding: false, doubleQuotedMinMultiLineLength: 1_000_000 });
};

/** 日本時間の ISO 8601（記事の frontmatter の書き方に合わせる） */
export const toJst = (date: Date): string =>
  `${new Date(date.getTime() + 9 * 3600_000).toISOString().slice(0, 19)}+09:00`;
