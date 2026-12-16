const SITE_URL = 'https://kosui.me';
const PERSON_ID = `${SITE_URL}/aboutme#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export type JsonLd = Readonly<Record<string, unknown>>;

const author: JsonLd = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: '岩佐 幸翠',
  alternateName: 'kosui',
  url: `${SITE_URL}/aboutme`,
  image: 'https://icon.kosui.me',
  jobTitle: 'プリンシパルエンジニア',
  worksFor: { '@type': 'Organization', name: '株式会社カケハシ' },
  sameAs: [
    'https://github.com/iwasa-kosui',
    'https://x.com/kosui_me',
    'https://www.hatena.ne.jp/kosui_me/',
  ],
};

const personJsonLd = (): JsonLd => ({
  '@context': 'https://schema.org',
  ...author,
});

const websiteJsonLd = (): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: `${SITE_URL}/`,
  name: 'kosui',
  alternateName: 'kosui.me',
  inLanguage: 'ja',
  publisher: { '@id': PERSON_ID },
});

type Article = Readonly<{
  url: string;
  title: string;
  description?: string;
  image: string;
  publishedTime: string;
  modifiedTime?: string;
  /** 記事が属するテーマの名前。articleSection に使う */
  sections?: readonly string[];
}>;

const toIsoString = (value: string): string | undefined => {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
};

const blogPostingJsonLd = (article: Article): JsonLd => {
  const datePublished = toIsoString(article.publishedTime);
  const dateModified = (article.modifiedTime ? toIsoString(article.modifiedTime) : undefined) ?? datePublished;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': article.url },
    url: article.url,
    headline: article.title,
    ...(article.description ? { description: article.description } : {}),
    image: [article.image],
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(article.sections && article.sections.length > 0 ? { articleSection: [...article.sections] } : {}),
    inLanguage: 'ja',
    author,
    publisher: { '@id': PERSON_ID },
    isPartOf: { '@id': WEBSITE_ID },
  };
};

type BreadcrumbItem = Readonly<{ name: string; url: string }>;

/**
 * パンくずリスト。items はトップページから現在のページまでの順に並べる。
 */
const breadcrumbListJsonLd = (items: readonly BreadcrumbItem[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: item.url,
  })),
});

type CollectionPage = Readonly<{
  url: string;
  name: string;
  description: string;
  items: readonly BreadcrumbItem[];
}>;

/**
 * テーマページのように、記事への入口をまとめたページ。items には、ページに並べた記事を載せる。
 */
const collectionPageJsonLd = (page: CollectionPage): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  url: page.url,
  name: page.name,
  description: page.description,
  inLanguage: 'ja',
  isPartOf: { '@id': WEBSITE_ID },
  author: { '@id': PERSON_ID },
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: page.items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url,
    })),
  },
});

/**
 * 自己紹介のページ。主題が著者本人であることを ProfilePage で示す。
 */
const profilePageJsonLd = (url: string): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  url,
  inLanguage: 'ja',
  isPartOf: { '@id': WEBSITE_ID },
  mainEntity: author,
});

/**
 * `<script type="application/ld+json">` に埋め込む文字列にする。
 * 記事タイトルに `</script>` が含まれていてもタグが閉じないよう、`<` をエスケープする。
 */
const serialize = (jsonLd: JsonLd): string => JSON.stringify(jsonLd).replace(/</g, '\\u003c');

export const StructuredData = {
  person: personJsonLd,
  website: websiteJsonLd,
  blogPosting: blogPostingJsonLd,
  breadcrumbList: breadcrumbListJsonLd,
  collectionPage: collectionPageJsonLd,
  profilePage: profilePageJsonLd,
  toIsoString,
  serialize,
} as const;
