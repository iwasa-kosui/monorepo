import type { ChangeKind, ChangelogEntry } from '../data/changelog.ts';
import {
  absolute,
  breadcrumbHtml,
  breadcrumbJsonLd,
  CHANGELOG_PATH,
  escapeHtml,
  FOOTER_HTML,
  pageHtml,
  SITE_NAME,
} from './layout.ts';

const KIND_LABEL: Readonly<Record<ChangeKind, string>> = {
  data: '割引の情報',
  feature: '機能',
  fix: '修正',
};

const dateLabel = (date: string): string => {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}年${m}月${d}日`;
};

/** 更新履歴のページ（/changelog/） */
export const changelogHtml = (entries: readonly ChangelogEntry[]): string => {
  const url = absolute(CHANGELOG_PATH);
  const title = `更新履歴 | ${SITE_NAME}`;
  const description = `${SITE_NAME}に追加した割引の情報、新しい機能、修正した内容を、日付ごとにまとめています。`;
  const crumbs = [{ name: '更新履歴', path: CHANGELOG_PATH }];
  return pageHtml({
    path: CHANGELOG_PATH,
    title,
    description,
    jsonLd: [
      {
        '@type': 'WebPage',
        '@id': url,
        url,
        name: title,
        description,
        inLanguage: 'ja',
        dateModified: entries[0]?.date,
        isPartOf: { '@id': `${absolute('/')}#website` },
      },
      breadcrumbJsonLd(crumbs),
    ],
    main: `${breadcrumbHtml(crumbs)}
<h1>更新履歴</h1>
<p class="lead">${escapeHtml(description)}</p>
<p><a class="cta" href="/">地図で近くの割引を探す</a></p>
${
      entries.map((e) =>
        `<section aria-labelledby="d${e.date}"><h2 id="d${e.date}"><time datetime="${e.date}">${
          dateLabel(e.date)
        }</time></h2><ul>${
          e.changes.map((c) => `<li><strong>${KIND_LABEL[c.kind]}</strong>: ${escapeHtml(c.text)}</li>`).join('')
        }</ul></section>`
      ).join('\n')
    }
${FOOTER_HTML}`,
  });
};
