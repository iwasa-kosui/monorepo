import { describe, expect, it } from 'vitest';

import { CHANGELOG } from '../data/changelog.ts';
import { changelogHtml } from './changelog.ts';

describe('CHANGELOG', () => {
  it('正しい日付が新しい順に並び、同じ日は 1 つにまとまっている', () => {
    const dates = CHANGELOG.map((e) => e.date);
    for (const d of dates) expect(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10)).toBe(d);
    expect(dates).toEqual([...new Set(dates)].sort().reverse());
  });
});

describe('changelogHtml', () => {
  it('日付ごとに種類と内容を出し、文字を逃がす', () => {
    const html = changelogHtml([{ date: '2026-12-07', changes: [{ kind: 'fix', text: '<b>を直した' }] }]);
    expect(html).toContain('<time datetime="2026-12-07">2026年12月7日</time>');
    expect(html).toContain('<li><strong>修正</strong>: &lt;b&gt;を直した</li>');
  });
});
