import { describe, expect, it } from 'vitest';

import { PLACE_AREAS } from '../data/place-areas.ts';
import { Rule } from '../domain/rule.ts';
import { RULES } from '../domain/rules.ts';
import { ruleAreas } from './rule-areas.ts';
import {
  discountsHtml,
  groupByGenre,
  homeFallbackHtml,
  homeJsonLd,
  jsonLdScript,
  latestCheckedAt,
  llmsFullTxt,
  llmsTxt,
  robotsTxt,
  sitemapXml,
  websiteJsonLd,
} from './site.ts';

const rule = (over: Partial<Rule>): Rule =>
  Rule.schema.parse({
    id: 'sample',
    title: 'サンプル館',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '手帳の提示',
    sourceUrl: 'https://example.com/fee',
    checkedAt: '2026-01-01',
    match: { names: ['サンプル館'], brands: [], osmFilter: null },
    ...over,
  });

describe('groupByGenre', () => {
  it('ジャンルの順に分け、名前順に並べ、空のジャンルは出さない', () => {
    const groups = groupByGenre([
      rule({ id: 'b', title: 'い館', genre: 'garden' }),
      rule({ id: 'a', title: 'あ館', genre: 'museum' }),
      rule({ id: 'c', title: 'う館', genre: 'museum' }),
      rule({ id: 'd', title: 'あ園', genre: 'garden' }),
    ]);
    expect(groups.map((g) => g.genre)).toEqual(['museum', 'garden']);
    expect(groups[1]?.rules.map((r) => r.title)).toEqual(['あ園', 'い館']);
  });
});

describe('latestCheckedAt', () => {
  it('最も新しい確認日を返す', () => {
    expect(latestCheckedAt([rule({ checkedAt: '2026-03-01' }), rule({ checkedAt: '2026-05-02' })])).toBe('2026-05-02');
  });
});

describe('jsonLdScript', () => {
  it('</script> で閉じられないように < を逃がす', () => {
    const html = jsonLdScript({ text: '</script><script>alert(1)</script>' });
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(JSON.parse(html.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, ''))).toEqual({
      text: '</script><script>alert(1)</script>',
    });
  });
});

describe('discountsHtml', () => {
  it('制度の内容と出典を HTML に逃がして入れる', () => {
    const html = discountsHtml([rule({ title: '<b>館</b> & "庭"', assistant: null })]);
    expect(html).toContain('&lt;b&gt;館&lt;/b&gt; &amp; &quot;庭&quot;');
    expect(html).not.toContain('<b>館</b>');
    expect(html).toContain('記載なし');
    expect(html).toContain('href="https://example.com/fee"');
    expect(html).toContain(
      '<link rel="canonical" href="https://disability.kosui.me/discounts/" />',
    );
  });

  it('実際のルールをすべて載せる', () => {
    const html = discountsHtml(RULES);
    for (const r of RULES) expect(html).toContain(`id="rule-${r.id}"`);
  });
});

describe('homeFallbackHtml', () => {
  it('一覧ページへのリンクとよくある質問を含む', () => {
    const html = homeFallbackHtml([rule({})]);
    expect(html).toContain('href="/discounts/"');
    expect(html).toContain('よくある質問');
    expect(html).toContain('<a href="/llms.txt">llms.txt</a>');
    expect(html).toContain('<a href="/openapi.json">OpenAPI</a>');
  });
});

describe('websiteJsonLd', () => {
  it('サイト名を、トップページの URL と一緒に WebSite だけで書く', () => {
    expect(websiteJsonLd()).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: '障害者割引マップ',
      alternateName: ['割引マップ'],
      url: 'https://disability.kosui.me/',
    });
  });
});

describe('homeJsonLd', () => {
  it('JSON にでき、件数を書く', () => {
    const json = JSON.stringify(homeJsonLd([rule({}), rule({ id: 'x' })]));
    expect(json).toContain('割引の制度 2 件');
    expect(json).toContain('"FAQPage"');
  });
});

describe('llms', () => {
  it('llms.txt は H1 と要約で始まる', () => {
    const txt = llmsTxt([rule({})]);
    expect(txt.startsWith('# 障害者割引マップ\n\n> ')).toBe(true);
    expect(txt).toContain('/llms-full.txt');
  });

  it('llms.txt に都道府県別・種類別のページの Markdown 版を載せる', () => {
    const txt = llmsTxt([rule({})], {
      prefectures: [{ path: '/prefectures/tokyo/', label: '東京都', count: 3 }],
      categories: [],
    });
    expect(txt).toContain('## 都道府県別');
    expect(txt).toContain('- [東京都（3 件）](https://disability.kosui.me/prefectures/tokyo/index.md)');
    expect(txt).not.toContain('## 施設の種類別');
  });

  it('llms.txt に API と MCP の使い方を載せる', () => {
    const txt = llmsTxt([rule({})]);
    expect(txt).toContain('https://disability.kosui.me/openapi.json');
    expect(txt).toContain('`https://disability.kosui.me/mcp`');
    expect(txt).toContain('### GET /api/v1/places');
    expect(txt).toContain('`assistantFree`（介助者も無料）');
  });

  it('llms-full.txt は Markdown を壊す文字を逃がす', () => {
    const txt = llmsFullTxt([rule({ title: '*館*', conditions: '[注意] 1|2' })]);
    expect(txt).toContain('### \\*館\\*');
    expect(txt).toContain('- 条件: \\[注意\\] 1\\|2');
    expect(txt).toContain('- 出典: https://example.com/fee（2026-01-01 確認）');
  });
});

describe('robots / sitemap', () => {
  it('sitemap を案内し、コメントの API だけ拾わせない', () => {
    expect(robotsTxt()).toContain('Sitemap: https://disability.kosui.me/sitemap.xml');
    expect(robotsTxt()).toContain('Disallow: /api/comments');
    expect(robotsTxt()).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=no');
  });

  it('sitemap に都道府県別・種類別のページも載せる', () => {
    expect(sitemapXml([rule({})], ['/prefectures/tokyo/'])).toContain(
      '<loc>https://disability.kosui.me/prefectures/tokyo/</loc>',
    );
  });

  it('一覧のページは「障害者割引一覧」を題と見出しに入れ、Google が読む 2MB に余裕を持って収める', () => {
    const html = discountsHtml(RULES, undefined, ruleAreas({ places: [], discounts: [] }, RULES, PLACE_AREAS));
    expect(html).toMatch(/<title>障害者割引一覧/);
    expect(html).toContain('<h1>障害者割引一覧</h1>');
    expect(new TextEncoder().encode(html).byteLength).toBeLessThan(1_900_000);
  });

  it('種類と地域を出し、検索欄は JS が動くまで隠しておく', () => {
    const r = rule({ title: 'すみだ水族館', category: 'aquarium' });
    const html = discountsHtml([r], undefined, new Map([['すみだ水族館', '東京都墨田区']]));
    expect(html).toContain('<p class="meta">水族館・東京都墨田区</p>');
    expect(html).toContain('<form id="list-search" role="search" hidden>');
  });

  it('sitemap にトップと一覧を載せる', () => {
    const xml = sitemapXml([rule({ checkedAt: '2026-02-03' })]);
    expect(xml).toContain('<loc>https://disability.kosui.me/</loc>');
    expect(xml).toContain('<loc>https://disability.kosui.me/discounts/</loc>');
    expect(xml).toContain('<lastmod>2026-02-03</lastmod>');
    expect(xml).toContain('<loc>https://disability.kosui.me/llms.txt</loc>');
    expect(xml).toContain('<loc>https://disability.kosui.me/llms-full.txt</loc>');
    expect(xml).toContain('<loc>https://disability.kosui.me/changelog/</loc>');
  });
});
