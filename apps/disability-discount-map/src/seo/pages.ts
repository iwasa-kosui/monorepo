import { locationOf, placeMarkdown, toApiPlace } from '../api/format.ts';
import { PlaceIndex, type PlaceIndexRow } from '../api/place-index.ts';
import type { ApiPlace } from '../api/schema.ts';
import { Category, type CategoryId } from '../domain/category.ts';
import { Genre } from '../domain/genre.ts';
import { Prefecture, PREFECTURES } from '../domain/prefecture.ts';
import {
  absolute,
  breadcrumbHtml,
  breadcrumbJsonLd,
  type Crumb,
  escapeHtml,
  escapeMarkdown,
  FOOTER_HTML,
  pageHtml,
  SITE_NAME,
} from './layout.ts';
import { LIST_SEARCH_HTML, LIST_SEARCH_SCRIPT } from './list-search.ts';
import { DISCOUNTS_LABEL, DISCOUNTS_PATH, type HubLink, hubLinksHtml, type Hubs } from './site.ts';

/**
 * 都道府県別・種類別の静的なページ。「東京都 障害者手帳 割引」「水族館 障害者割引」のような検索の入口にする。
 * 中身は場所のデータ（API の索引）から作る。チェーンの店は 1 店ずつ並べず、制度ごとに店の数をまとめる。
 * 同じ内容の Markdown（index.md）も書き出し、AI が読みやすいようにする。
 */

/** 場所がこれより少ない種類のページは作らない（中身の薄いページを増やさない） */
export const MIN_PLACES_PER_PAGE = 3;
/** 構造化データの ItemList に入れる場所の数の上限（HTML が大きくなりすぎないように） */
const MAX_ITEM_LIST = 100;
/** FAQ の答えに挙げる施設の数 */
const FAQ_EXAMPLES = 5;

export const prefecturePath = (p: Prefecture): string => `/prefectures/${Prefecture.slug(p)}/`;
export const categoryPath = (c: CategoryId): string => `/categories/${c.replaceAll('_', '-')}/`;

export type SeoPage = Readonly<{ path: string; html: string; markdown: string; lastmod: string }>;

type ChainGroup = Readonly<{ name: string; stores: number; place: ApiPlace }>;

/** チェーンの店を、同じ割引（制度）ごとにまとめる */
const chainGroups = (index: PlaceIndex, rows: readonly PlaceIndexRow[]): ChainGroup[] => {
  const groups = new Map<string, { rows: PlaceIndexRow[] }>();
  for (const row of rows) {
    const key = row.discounts.join(',');
    const g = groups.get(key) ?? { rows: [] };
    g.rows.push(row);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map(({ rows: [first, ...rest] }) => {
      const place = toApiPlace(index, first!);
      return {
        name: place.discounts.find((d) => d.source !== null)?.source ?? place.name,
        stores: rest.length + 1,
        place,
      };
    })
    .toSorted((a, b) => b.stores - a.stores || a.name.localeCompare(b.name, 'ja'));
};

const byName = (a: ApiPlace, b: ApiPlace): number => a.name.localeCompare(b.name, 'ja');

/** 割引の補足は本人と介助者で同じことが多いので、重ねて出さない */
const notesOf = (p: ApiPlace): string[] => [...new Set(p.discounts.flatMap((d) => (d.note === null ? [] : [d.note])))];

const priceOf = (p: ApiPlace, target: 'disabled' | 'assistant'): string => {
  const ds = p.discounts.filter((d) => d.target === target);
  return ds.length === 0
    ? '記載なし'
    : ds.map((d) => `${d.price}${d.residents_only ? '（住民限定）' : ''}`).join(' / ');
};

const sourceUrlsOf = (p: ApiPlace): string[] => [
  ...new Set(p.discounts.flatMap((d) => (d.source_url === null ? [] : [d.source_url]))),
];

const placeHtml = (p: ApiPlace): string =>
  [
    `<li>`,
    `<h3>${escapeHtml(p.name)}</h3>`,
    `<dl>`,
    `<dt>種類</dt><dd>${escapeHtml(p.category_label ?? p.genre_label)}</dd>`,
    locationOf(p) === null ? '' : `<dt>場所</dt><dd>${escapeHtml(locationOf(p)!)}</dd>`,
    `<dt>本人</dt><dd>${escapeHtml(priceOf(p, 'disabled'))}</dd>`,
    `<dt>介助者</dt><dd>${escapeHtml(priceOf(p, 'assistant'))}</dd>`,
    ...notesOf(p).map((n) => `<dt>条件</dt><dd>${escapeHtml(n)}</dd>`),
    ...sourceUrlsOf(p).map((u) =>
      `<dt>出典</dt><dd><a href="${escapeHtml(u)}" rel="noopener noreferrer">${escapeHtml(u)}</a></dd>`
    ),
    `</dl>`,
    `<p><a href="${escapeHtml(p.map_url)}">地図で見る</a></p>`,
    `</li>`,
  ].join('');

const chainHtml = (c: ChainGroup): string =>
  [
    `<li>`,
    `<h3>${escapeHtml(c.name)}（${c.stores} 店）</h3>`,
    `<dl>`,
    `<dt>本人</dt><dd>${escapeHtml(priceOf(c.place, 'disabled'))}</dd>`,
    `<dt>介助者</dt><dd>${escapeHtml(priceOf(c.place, 'assistant'))}</dd>`,
    ...notesOf(c.place).map((n) => `<dt>条件</dt><dd>${escapeHtml(n)}</dd>`),
    ...sourceUrlsOf(c.place).map((u) =>
      `<dt>出典</dt><dd><a href="${escapeHtml(u)}" rel="noopener noreferrer">${escapeHtml(u)}</a></dd>`
    ),
    `</dl>`,
    `</li>`,
  ].join('');

const chainMarkdown = (c: ChainGroup): string =>
  [
    `### ${escapeMarkdown(c.name)}（${c.stores} 店）`,
    '',
    `- 本人: ${escapeMarkdown(priceOf(c.place, 'disabled'))}`,
    `- 介助者: ${escapeMarkdown(priceOf(c.place, 'assistant'))}`,
    ...notesOf(c.place).map((n) => `- 条件: ${escapeMarkdown(n)}`),
    ...sourceUrlsOf(c.place).map((u) => `- 出典: ${u}`),
  ].join('\n');

/** schema.org の型。分からなければ観光地にする */
const SCHEMA_TYPES: Partial<Record<CategoryId, string>> = {
  art_museum: 'Museum',
  museum: 'Museum',
  science: 'Museum',
  zoo: 'Zoo',
  aquarium: 'Aquarium',
  park: 'Park',
  garden: 'Park',
  botanical: 'Park',
  temple: 'PlaceOfWorship',
  cinema: 'MovieTheater',
  theatre: 'PerformingArtsTheater',
  library: 'Library',
  pool: 'PublicSwimmingPool',
  gym: 'SportsActivityLocation',
  theme_park: 'AmusementPark',
  bowling: 'BowlingAlley',
  karaoke: 'EntertainmentBusiness',
  parking: 'ParkingFacility',
  bicycle_parking: 'ParkingFacility',
};

const itemListJsonLd = (url: string, name: string, places: readonly ApiPlace[]): unknown => ({
  '@type': 'ItemList',
  '@id': `${url}#places`,
  name,
  numberOfItems: places.length,
  itemListElement: places.slice(0, MAX_ITEM_LIST).map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    item: {
      '@type': (p.category === null ? undefined : SCHEMA_TYPES[p.category as CategoryId]) ?? 'TouristAttraction',
      name: p.name,
      url: p.map_url,
      ...(p.website === null ? {} : { sameAs: p.website }),
      ...(locationOf(p) === null
        ? {}
        : { address: { '@type': 'PostalAddress', addressCountry: 'JP', streetAddress: locationOf(p) } }),
      geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon },
    },
  })),
});

type Faq = Readonly<{ question: string; answer: string }>;

const faqJsonLd = (url: string, faqs: readonly Faq[]): unknown => ({
  '@type': 'FAQPage',
  '@id': `${url}#faq`,
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.question,
    acceptedAnswer: { '@type': 'Answer', text: f.answer },
  })),
});

const listNames = (places: readonly ApiPlace[]): string =>
  places.slice(0, FAQ_EXAMPLES).map((p) => `${p.name}${p.area === null ? '' : `（${p.area.split(' ')[0]}）`}`).join(
    '、',
  )
  + (places.length > FAQ_EXAMPLES ? ` など ${places.length} 件` : '');

type Section = Readonly<{ id: string; heading: string; places: readonly ApiPlace[] }>;

type PageSpec = Readonly<{
  path: string;
  crumbs: readonly Crumb[];
  /** 「東京都」「水族館」 */
  subject: string;
  title: string;
  h1: string;
  description: string;
  /** 先頭に置く、答えになる要約 */
  summary: string;
  sections: readonly Section[];
  chains: readonly ChainGroup[];
  faqs: readonly Faq[];
  related: readonly Readonly<{ heading: string; id: string; links: readonly HubLink[] }>[];
  lastmod: string;
  fetchedAt: string;
}>;

const renderPage = (spec: PageSpec): SeoPage => {
  const url = absolute(spec.path);
  const all = spec.sections.flatMap((s) => s.places);
  const markdownPath = `${spec.path}index.md`;
  // 短い一覧は見渡せるので、検索欄を出さない
  const searchable = spec.sections.reduce((n, x) => n + x.places.length, 0) + spec.chains.length >= 20;
  const html = pageHtml({
    path: spec.path,
    title: spec.title,
    description: spec.description,
    markdownPath,
    jsonLd: [
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: spec.title,
        description: spec.description,
        inLanguage: 'ja',
        dateModified: spec.lastmod,
        isPartOf: { '@id': `${absolute('/')}#website` },
        mainEntity: { '@id': `${url}#places` },
      },
      breadcrumbJsonLd(spec.crumbs),
      itemListJsonLd(url, spec.h1, all),
      faqJsonLd(url, spec.faqs),
    ],
    main: [
      breadcrumbHtml(spec.crumbs),
      `<h1>${escapeHtml(spec.h1)}</h1>`,
      `<p class="lead summary">${escapeHtml(spec.summary)}</p>`,
      `<p>料金や制度は変わることがあります。お出かけ前に、各施設の出典の公式ページで確かめてください。データの更新: ${
        spec.fetchedAt.slice(0, 10)
      }</p>`,
      `<p><a class="cta" href="/">地図で近くの割引を探す</a></p>`,
      searchable ? LIST_SEARCH_HTML : '',
      spec.sections.length > 1
        ? `<nav aria-labelledby="toc" data-hide-on-search><h2 id="toc">目次</h2><ul class="links">${
          spec.sections.map((s) => `<li><a href="#${s.id}">${escapeHtml(s.heading)}（${s.places.length}）</a></li>`)
            .join('')
        }${spec.chains.length > 0 ? '<li><a href="#chains">チェーン店</a></li>' : ''}</ul></nav>`
        : '',
      ...spec.sections.map((s) =>
        `<section aria-labelledby="${s.id}"><h2 id="${s.id}">${escapeHtml(s.heading)}</h2><ul class="rules">${
          s.places.map(placeHtml).join('\n')
        }</ul></section>`
      ),
      spec.chains.length > 0
        ? `<section aria-labelledby="chains"><h2 id="chains">チェーン店</h2><p>${
          escapeHtml(spec.subject)
        }にある、全国・地域のチェーンの店の割引です。店ごとの場所は地図で探せます。</p><ul class="rules">${
          spec.chains.map(chainHtml).join('\n')
        }</ul></section>`
        : '',
      `<section aria-labelledby="faq"><h2 id="faq">よくある質問</h2>${
        spec.faqs.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`).join('')
      }</section>`,
      ...spec.related.map((r) => hubLinksHtml(r.heading, r.id, r.links)),
      `<p><a href="${DISCOUNTS_PATH}">${DISCOUNTS_LABEL}（公式ページで確認した全国の制度）</a></p>`,
      FOOTER_HTML,
      searchable ? LIST_SEARCH_SCRIPT : '',
    ].filter((s) => s !== '').join('\n'),
  });
  const markdown = [
    `# ${spec.h1}`,
    '',
    `> ${spec.summary}`,
    '',
    `料金や制度は変わることがあります。利用前に、各施設の出典の公式ページで確かめてください。データの更新: ${
      spec.fetchedAt.slice(0, 10)
    }`,
    '',
    `HTML 版: ${url}`,
    `地図: ${absolute('/')}`,
    `条件で探す API: ${absolute('/llms.txt')}`,
    '',
    ...spec.sections.flatMap((s) => [`## ${s.heading}`, '', s.places.map(placeMarkdown).join('\n\n'), '']),
    ...(spec.chains.length > 0 ? ['## チェーン店', '', spec.chains.map(chainMarkdown).join('\n\n'), ''] : []),
    '## よくある質問',
    '',
    spec.faqs.map((f) => `### ${f.question}\n\n${f.answer}`).join('\n\n'),
    '',
  ].join('\n');
  return { path: spec.path, html, markdown, lastmod: spec.lastmod };
};

const countFree = (places: readonly ApiPlace[], target: 'disabled' | 'assistant') =>
  places.filter((p) => p.discounts.some((d) => d.target === target && d.free));

const summaryOf = (subject: string, places: readonly ApiPlace[], chains: readonly ChainGroup[]): string => {
  const free = countFree(places, 'disabled');
  const assistantFree = countFree(places, 'assistant');
  const chainStores = chains.reduce((n, c) => n + c.stores, 0);
  if (places.length === 0) {
    return `${subject}では、チェーンの店 ${chainStores} 店（${chains.length} 種類の割引）で、障害者手帳（身体・療育・精神）を見せると割引になります。`;
  }
  return [
    `${subject}で障害者手帳（身体・療育・精神）を見せると割引・無料になる施設は ${places.length} 件あります。`,
    `うち本人が無料になるのは ${free.length} 件、介助者（付き添い）も無料になるのは ${assistantFree.length} 件です。`,
    free.length > 0 ? `本人が無料になる主な施設は、${listNames(free)}です。` : '',
    chains.length > 0
      ? `このほか、チェーンの店 ${chainStores} 店（${chains.length} 種類の割引）でも割引があります。`
      : '',
  ].join('');
};

const faqsOf = (subject: string, places: readonly ApiPlace[], chains: readonly ChainGroup[]): Faq[] => {
  const free = countFree(places, 'disabled');
  const assistantFree = countFree(places, 'assistant');
  const mirairo = places.filter((p) => p.conditions.includes('mirairo'));
  return [
    {
      question: `${subject}で障害者手帳を見せると無料になる施設はどこですか？`,
      answer: free.length === 0
        ? `このサイトで確かめた中には、${subject}で本人が無料になる施設はありません。割引になる施設は ${places.length} 件あります。`
        : `${
          listNames(free)
        }で、障害者手帳を見せた本人が無料になります。条件は施設ごとに違うので、公式ページで確かめてください。`,
    },
    {
      question: `${subject}で介助者（付き添い）も無料になる施設はありますか？`,
      answer: assistantFree.length === 0
        ? `このサイトで確かめた中には、${subject}で介助者も無料になる施設はありません。`
        : `${listNames(assistantFree)}で、介助者も無料になります。多くは介助者 1 名までです。`,
    },
    ...(mirairo.length > 0
      ? [{
        question: `${subject}でミライロIDが使える施設はありますか？`,
        answer: `${listNames(mirairo)}で、障害者手帳の代わりにミライロIDを見せられます。`,
      }]
      : []),
    ...(chains.length > 0
      ? [{
        question: `${subject}で障害者割引のあるチェーン店はありますか？`,
        answer: `${
          chains.slice(0, FAQ_EXAMPLES).map((c) => `${c.name}（${c.stores} 店）`).join('、')
        }などで、障害者手帳を見せると割引になります。`,
      }]
      : []),
  ];
};

export type SeoPagesInput = Readonly<{ index: PlaceIndex; lastmod: string }>;

/** 都道府県別・種類別のページと、ほかのページから張るリンク */
export const buildSeoPages = ({ index, lastmod }: SeoPagesInput): Readonly<{ pages: SeoPage[]; hubs: Hubs }> => {
  const byPrefecture = new Map<Prefecture, PlaceIndexRow[]>();
  const byCategory = new Map<CategoryId, PlaceIndexRow[]>();
  const push = <K>(map: Map<K, PlaceIndexRow[]>, key: K | undefined, row: PlaceIndexRow) => {
    if (key === undefined) return;
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  };
  for (const row of index.places) {
    push(byPrefecture, row.prefecture, row);
    push(byCategory, row.category, row);
  }
  const prefectures = PREFECTURES.filter((p) => (byPrefecture.get(p)?.length ?? 0) >= MIN_PLACES_PER_PAGE);
  const categories = Category.all()
    .map((c) => c.id)
    .filter((c) => (byCategory.get(c)?.length ?? 0) >= MIN_PLACES_PER_PAGE);
  const hubs: Hubs = {
    prefectures: prefectures.map((p) => ({ path: prefecturePath(p), label: p, count: byPrefecture.get(p)!.length })),
    categories: categories.map((c) => ({
      path: categoryPath(c),
      label: Category.info(c).label,
      count: byCategory.get(c)!.length,
    })),
  };
  const split = (rows: readonly PlaceIndexRow[]) => ({
    places: rows.filter((r) => r.chain !== true).map((r) => toApiPlace(index, r)),
    chains: chainGroups(index, rows.filter((r) => r.chain === true)),
  });

  const prefecturePages = prefectures.map((pref): SeoPage => {
    const rows = byPrefecture.get(pref)!;
    const { places, chains } = split(rows);
    const sections = Genre.all()
      .map((g) => ({ id: g.id, heading: g.label, places: places.filter((p) => p.genre === g.id).toSorted(byName) }))
      .filter((s) => s.places.length > 0);
    const inPref = new Set(rows.flatMap((r) => (r.category === undefined ? [] : [r.category])));
    return renderPage({
      path: prefecturePath(pref),
      crumbs: [{ name: DISCOUNTS_LABEL, path: DISCOUNTS_PATH }, { name: pref, path: prefecturePath(pref) }],
      subject: pref,
      title: `${pref}の障害者割引・無料の施設 ${places.length} 件（博物館・動物園・水族館など）| ${SITE_NAME}`,
      h1: `${pref}で障害者手帳の割引・無料が使える施設`,
      description:
        `${pref}で障害者手帳（身体・療育・精神）を見せると割引・無料になる博物館・美術館・動物園・水族館・公園・映画館など ${places.length} 件の料金と、介助者の扱い・条件・公式ページをまとめました。`,
      summary: summaryOf(pref, places, chains),
      sections,
      chains,
      faqs: faqsOf(pref, places, chains),
      related: [
        {
          heading: `${pref}の施設を種類から探す`,
          id: 'categories',
          links: hubs.categories.filter((c) => categories.some((id) => categoryPath(id) === c.path && inPref.has(id))),
        },
        { heading: 'ほかの都道府県', id: 'prefectures', links: hubs.prefectures.filter((p) => p.label !== pref) },
      ],
      lastmod,
      fetchedAt: index.fetchedAt,
    });
  });

  const categoryPages = categories.map((cat): SeoPage => {
    const info = Category.info(cat);
    const rows = byCategory.get(cat)!;
    const { places, chains } = split(rows);
    const sections = PREFECTURES
      .map((pref) => ({
        id: Prefecture.slug(pref),
        heading: pref,
        places: places.filter((p) => p.prefecture === pref).toSorted(byName),
      }))
      .filter((s) => s.places.length > 0);
    const subject = `全国の${info.label}`;
    return renderPage({
      path: categoryPath(cat),
      crumbs: [{ name: DISCOUNTS_LABEL, path: DISCOUNTS_PATH }, { name: info.label, path: categoryPath(cat) }],
      subject,
      title: `障害者割引・無料の${info.label} ${
        places.length + chains.reduce((n, c) => n + c.stores, 0)
      } 件（都道府県別）| ${SITE_NAME}`,
      h1: `障害者手帳で割引・無料になる${info.label}`,
      description:
        `障害者手帳（身体・療育・精神）を見せると割引・無料になる全国の${info.label}を、都道府県別にまとめました。本人と介助者の料金・条件・公式ページへのリンクつき。`,
      summary: summaryOf(subject, places, chains),
      sections,
      chains,
      faqs: faqsOf(subject, places, chains),
      related: [
        { heading: 'ほかの種類', id: 'categories', links: hubs.categories.filter((c) => c.label !== info.label) },
        { heading: '都道府県から探す', id: 'prefectures', links: hubs.prefectures },
      ],
      lastmod,
      fetchedAt: index.fetchedAt,
    });
  });

  return { pages: [...prefecturePages, ...categoryPages], hubs };
};
