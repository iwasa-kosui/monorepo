import { describe, expect, it } from 'vitest';

import { findPublicArtifactViolations } from '../publicArtifactPolicy.mjs';

describe('findPublicArtifactViolations', () => {
  it('rejects tracked production binding IDs and generated files', () => {
    expect(findPublicArtifactViolations({
      files: [
        {
          path: 'apps/iori/workers/iori/wrangler.jsonc',
          text: '{"database_id":"11111111-1111-4111-8111-111111111111"}',
        },
        { path: 'apps/example/terraform.tfstate', text: '' },
        { path: 'apps/example/terraform.tfstate.backup', text: '' },
        { path: 'apps/example/.terraform/terraform.tfstate', text: '' },
        { path: 'apps/example/backend.tfbackend', text: '' },
      ],
    })).toEqual([
      'apps/iori/workers/iori/wrangler.jsonc must not be tracked',
      'apps/example/terraform.tfstate must not be tracked',
      'apps/example/terraform.tfstate.backup must not be tracked',
      'apps/example/.terraform/terraform.tfstate must not be tracked',
      'apps/example/backend.tfbackend must not be tracked',
    ]);
  });

  it('does not reject an example UUID in local config', () => {
    expect(findPublicArtifactViolations({
      files: [
        {
          path: 'apps/iori/workers/iori/wrangler.local.jsonc',
          text: '{"database_id":"00000000-0000-4000-8000-000000000001"}',
        },
      ],
    })).toEqual([]);
  });

  it('rejects tracked NDJSON data and export directories', () => {
    expect(findPublicArtifactViolations({
      files: [
        { path: 'apps/iori/exports/users.ndjson', text: '{"userId":"private"}\n' },
        { path: 'apps/iori/tmp/users.ndjson', text: '{"userId":"private"}\n' },
      ],
    })).toEqual([
      'apps/iori/exports/users.ndjson must not be tracked',
      'apps/iori/tmp/users.ndjson must not be tracked',
    ]);
  });

  it('allows checked-in schema and static manifest fixtures', () => {
    expect(findPublicArtifactViolations({
      files: [
        { path: 'apps/iori/drizzle-d1/0000_boring_xavin.sql', text: 'create table users ();' },
        { path: 'apps/iori/workers/iori/public/manifest.json', text: '{"name":"iori"}\n' },
      ],
    })).toEqual([]);
  });

  it('rejects a production KV namespace ID only in Cloudflare files', () => {
    expect(findPublicArtifactViolations({
      files: [
        {
          path: 'apps/iori/workers/iori/wrangler.deploy.template.jsonc',
          text: '{"id":"0123456789abcdef0123456789abcdef"}',
        },
        {
          path: 'apps/iori/src/domain/actor.ts',
          text: '{"id":"0123456789abcdef0123456789abcdef"}',
        },
      ],
    })).toEqual([
      'apps/iori/workers/iori/wrangler.deploy.template.jsonc contains a production Cloudflare binding ID',
    ]);
  });
});
