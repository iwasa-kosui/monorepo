import { describe, expect, it } from 'vitest';

import { markdownPathFor, prefersMarkdown } from './negotiation.ts';

describe('prefersMarkdown', () => {
  it('Markdown を HTML より好むときだけ Markdown にする', () => {
    expect(prefersMarkdown('text/markdown')).toBe(true);
    expect(prefersMarkdown('text/markdown, text/html;q=0.9')).toBe(true);
    expect(prefersMarkdown('text/html, text/markdown;q=0.9')).toBe(false);
    expect(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8')).toBe(false);
    expect(prefersMarkdown('*/*')).toBe(false);
    expect(prefersMarkdown('text/markdown;q=0')).toBe(false);
    expect(prefersMarkdown(null)).toBe(false);
  });
});

describe('markdownPathFor', () => {
  it('静的なページの Markdown 版を返す', () => {
    expect(markdownPathFor('/')).toBe('/llms.txt');
    expect(markdownPathFor('/discounts/')).toBe('/llms-full.txt');
    expect(markdownPathFor('/prefectures/tokyo/')).toBe('/prefectures/tokyo/index.md');
    expect(markdownPathFor('/categories/art-museum/')).toBe('/categories/art-museum/index.md');
    expect(markdownPathFor('/prefectures/../x/')).toBeUndefined();
    expect(markdownPathFor('/og.png')).toBeUndefined();
  });
});
