import { describe, expect, it } from 'vitest';

import { MCP_TOOLS } from '../api/mcp.ts';
import { aiHtml } from './ai.ts';
import { AI_PATH } from './layout.ts';
import { markdownPathFor } from './negotiation.ts';
import { homeFallbackHtml, sitemapXml } from './site.ts';

describe('aiHtml', () => {
  it('MCP サーバーの URL と、あるツールをすべて案内する', () => {
    const html = aiHtml();
    expect(html).toContain('<code>https://disability.kosui.me/mcp</code>');
    for (const t of MCP_TOOLS) expect(html).toContain(`<code>${t.name}</code>`);
  });

  it('トップの本文と sitemap から届き、Markdown を好む AI には llms.txt を返す', () => {
    expect(homeFallbackHtml([])).toContain(`href="${AI_PATH}"`);
    expect(sitemapXml([])).toContain(`<loc>https://disability.kosui.me${AI_PATH}</loc>`);
    expect(markdownPathFor(AI_PATH)).toBe('/llms.txt');
  });
});
