import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { PLUGIN_API_VERSION, satisfiesApiVersion } from './version.js';

describe('satisfiesApiVersion', () => {
  it.each([
    ['^0.1.0', '0.1.0', true],
    ['^0.1.0', '0.1.9', true],
    ['^0.1.2', '0.1.1', false],
    ['^0.1.0', '0.2.0', false],
    ['^0.0.3', '0.0.3', true],
    ['^0.0.3', '0.0.4', false],
    ['^0.2.0', '0.1.0', false],
    ['^1.2.0', '1.2.0', true],
    ['^1.2.0', '1.9.9', true],
    ['^1.2.0', '1.1.9', false],
    ['^1.2.0', '2.0.0', false],
    ['^1.2.0', '0.1.0', false],
    ['^1.0.0', '1.10.0', true],
  ])('範囲 %s に版 %s が入るか: %s', (range, version, expected) => {
    expect(satisfiesApiVersion(range, version)).toBe(expected);
  });

  it.each(['0.1.0', '~0.1.0', '>=0.1.0', '^0.1', '^0.1.x', '^01.0.0', '*', '', '^0.1.0 || ^1.0.0', '^0.1.0-beta.1'])(
    '^X.Y.Z の形ではない範囲 %j は、どの版も満たさない',
    (range) => {
      expect(satisfiesApiVersion(range, '0.1.0')).toBe(false);
    },
  );

  it('版を省略すると、本体が受け付ける版と比べる', () => {
    expect(satisfiesApiVersion('^0.1.0')).toBe(true);
    expect(satisfiesApiVersion('^0.2.0')).toBe(false);
  });
});

describe('PLUGIN_API_VERSION', () => {
  it('package.json の version と一致する', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };

    expect(PLUGIN_API_VERSION).toBe(manifest.version);
  });
});
