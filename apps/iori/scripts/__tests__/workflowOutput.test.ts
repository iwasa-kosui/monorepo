import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { assertWorkflowOutput } from '../assert-workflow-output.mjs';

describe('assertWorkflowOutput', () => {
  it.each([
    ['a VAPID private key', 'VAPID_PRIVATE_KEY=private-key-material'],
    ['a Cloudflare API token', 'CLOUDFLARE_API_TOKEN=token-material'],
    ['a standalone token-shaped value', 'aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789-_aBcDeFgHiJkLmNoPqRsTuVwX'],
    ['a Cloudflare binding UUID', 'wrangler config database_id = 11111111-1111-4111-8111-111111111111'],
    ['a Cloudflare-context 32-hex binding ID', 'cloudflare zone_id = 0123456789abcdef0123456789abcdef'],
    ['a SQL data export', 'INSERT INTO users (id) VALUES (\'fixture\')'],
    ['an absolute repository path', `${resolve(process.cwd(), '../..')}/apps/iori/wrangler.jsonc`],
  ])('rejects %s', (_name, output) => {
    expect(assertWorkflowOutput(output)).not.toEqual([]);
  });

  it('allows ordinary build summaries and fixture identifiers', () => {
    expect(assertWorkflowOutput([
      'vite v7.3.1 built in 145ms',
      'tests: 42 passed',
      'fixture token: short-fixture-value',
      'fixture migration id: 00000000-0000-4000-8000-000000000001',
    ].join('\n'))).toEqual([]);
  });
});
