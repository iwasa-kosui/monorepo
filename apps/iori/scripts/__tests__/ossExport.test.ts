import { describe, expect, it } from 'vitest';

import { findOutputDirectoryError, planOssExport } from '../ossExport.ts';

const requiredFiles = [
  '.editorconfig',
  '.npmrc',
  'dprint.json',
  'pnpm-lock.yaml',
  '.github/workflows/deploy-iori.yml',
  '.github/workflows/put-iori-bluesky-credential-key.yml',
  'apps/iori/LICENSE',
  'apps/iori/oss/README.md',
  'apps/iori/oss/package.json',
  'apps/iori/oss/pnpm-workspace.yaml',
  'apps/iori/oss/.gitignore',
  'apps/iori/oss/.github/workflows/ci.yml',
];

const destinationsOf = (trackedFiles: readonly string[]) => {
  const plan = planOssExport({ trackedFiles });
  if (!plan.ok) throw new Error(plan.errors.join('\n'));
  return plan.copies.map(({ to }) => to);
};

describe('planOssExport', () => {
  it('does not publish other apps, monorepo-only workflows or agent settings', () => {
    const destinations = destinationsOf([
      ...requiredFiles,
      'apps/iori/src/worker.ts',
      'apps/kosui-me/src/pages/index.astro',
      'apps/iori-other/README.md',
      'packages/result-extra/src/index.ts',
      'talks/2026/slides.md',
      'CLAUDE.md',
      '.claude/settings.json',
      '.githooks/commit-msg',
      '.github/workflows/ci.yml',
      '.github/workflows/deploy-kosui-me.yml',
    ]);

    expect(destinations.filter((to) => !to.startsWith('apps/iori/') && !to.startsWith('.github/'))).toEqual([
      '.editorconfig',
      '.gitignore',
      '.npmrc',
      'LICENSE',
      'README.md',
      'dprint.json',
      'package.json',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
    ]);
    expect(destinations).toContain('apps/iori/src/worker.ts');
    expect(destinations).not.toContain('apps/iori-other/README.md');
    // monorepo の ci.yml ではなく、公開リポジトリ用の雛形が ci.yml になる
    expect(destinations.filter((to) => to === '.github/workflows/ci.yml')).toHaveLength(1);
    expect(destinations.some((to) => to.startsWith('apps/iori/oss/'))).toBe(false);
  });

  it('publishes the shared packages iori depends on', () => {
    expect(destinationsOf([
      ...requiredFiles,
      'packages/result/src/index.ts',
      'packages/iori-plugin-api/src/index.ts',
    ])).toEqual(expect.arrayContaining([
      'packages/result/src/index.ts',
      'packages/iori-plugin-api/src/index.ts',
    ]));
  });

  it('rejects a template that would overwrite an exported file', () => {
    expect(planOssExport({
      trackedFiles: [...requiredFiles, 'apps/iori/README.md', 'apps/iori/oss/apps/iori/README.md'],
    })).toEqual({
      ok: false,
      errors: [
        'apps/iori/README.md is written by more than one source: apps/iori/README.md, apps/iori/oss/apps/iori/README.md',
      ],
    });
  });

  it('rejects an export without the root files the public repository needs', () => {
    expect(planOssExport({
      trackedFiles: requiredFiles.filter((path) => path !== 'apps/iori/oss/package.json' && path !== '.npmrc'),
    })).toEqual({
      ok: false,
      errors: ['package.json is missing from the export', '.npmrc is not tracked in the monorepo'],
    });
  });
});

describe('findOutputDirectoryError', () => {
  const repositoryRoot = '/work/monorepo';

  it.each([
    '/work/monorepo',
    '/work/monorepo/apps/iori/out',
    '/work',
    '/',
  ])('refuses %s, because clearing it would delete monorepo files', (outputDirectory) => {
    expect(findOutputDirectoryError({ repositoryRoot, outputDirectory })).toBeDefined();
  });

  it.each([
    '/work/iori',
    '/work/monorepo-export',
  ])('accepts %s', (outputDirectory) => {
    expect(findOutputDirectoryError({ repositoryRoot, outputDirectory })).toBeUndefined();
  });
});
