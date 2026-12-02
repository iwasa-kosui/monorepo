import { definePlugin, type PluginRoute } from '@iwasa-kosui/iori-plugin-api';
import { describe, expect, it } from 'vitest';

import { PluginRegistry } from './pluginRegistry.ts';

const route = (overrides: Partial<PluginRoute> = {}): PluginRoute => ({
  method: 'GET',
  path: '/ping',
  auth: 'public',
  handle: () => new Response('pong'),
  ...overrides,
});

const plugin = (
  overrides: Readonly<{ id?: string; apiVersion?: string; scope?: 'instance' | 'actor'; routes?: PluginRoute[] }> = {},
) =>
  definePlugin({
    id: overrides.id ?? 'sample',
    apiVersion: overrides.apiVersion ?? '^0.1.0',
    scope: overrides.scope ?? 'actor',
    extensions: { routes: overrides.routes ?? [route()] },
  });

const reasonsOf = (registry: PluginRegistry, pluginId: string): string =>
  registry.rejections.filter((rejection) => rejection.pluginId === pluginId).flatMap((rejection) => rejection.reasons)
    .join('\n');

describe('PluginRegistry.build', () => {
  it('正しいプラグインを id で引ける登録表にし、除外は 0 件にする', () => {
    const registry = PluginRegistry.build([plugin({ id: 'one' }), plugin({ id: 'two', scope: 'instance' })]);

    expect([...registry.plugins.keys()]).toEqual(['one', 'two']);
    expect(registry.rejections).toEqual([]);
  });

  it('id が重複したとき、先に書いたプラグインを残して後のプラグインを理由つきで除外する', () => {
    const first = plugin({ id: 'dup', routes: [route({ path: '/first' })] });
    const second = plugin({ id: 'dup', routes: [route({ path: '/second' })] });

    const registry = PluginRegistry.build([first, second]);

    expect(registry.plugins.get('dup')).toBe(first);
    expect(reasonsOf(registry, 'dup')).toContain('already used');
  });

  it.each(['^0.2.0', '^1.0.0', '^0.0.9'])('apiVersion %s が本体の版を含まないプラグインを除外する', (apiVersion) => {
    const registry = PluginRegistry.build([plugin({ apiVersion })]);

    expect(registry.plugins.size).toBe(0);
    expect(reasonsOf(registry, 'sample')).toContain('apiVersion');
  });

  it.each([
    'ping',
    '/a//b',
    '/a/',
    '/../x',
    '/a/../x',
    '/a/./b',
    '/a?x=1',
    '/a#x',
    '/a b',
    '/%2e%2e/x',
    '/a\\b',
    '/a:b',
  ])(
    'route の path %j を除外の理由にする',
    (path) => {
      const registry = PluginRegistry.build([plugin({ routes: [route({ path })] })]);

      expect(registry.plugins.size).toBe(0);
      expect(reasonsOf(registry, 'sample')).toContain('route path');
    },
  );

  it.each(['/', '/ping', '/a/b-c/d_e.f~g'])('route の path %j を受け付ける', (path) => {
    expect(PluginRegistry.build([plugin({ routes: [route({ path })] })]).plugins.size).toBe(1);
  });

  it('同じ method と path の route を持つプラグインを除外し、method が違えば受け付ける', () => {
    const duplicated = PluginRegistry.build([plugin({ routes: [route(), route({ auth: 'admin' })] })]);
    const differentMethod = PluginRegistry.build([plugin({ routes: [route(), route({ method: 'POST' })] })]);

    expect(reasonsOf(duplicated, 'sample')).toContain('more than once');
    expect(differentMethod.rejections).toEqual([]);
  });

  it('scope が instance のプラグインが auth が actor の route を持つとき除外する', () => {
    const registry = PluginRegistry.build([
      plugin({ id: 'sitewide', scope: 'instance', routes: [route({ auth: 'actor' })] }),
      plugin({ id: 'personal', scope: 'actor', routes: [route({ auth: 'actor' })] }),
    ]);

    expect([...registry.plugins.keys()]).toEqual(['personal']);
    expect(reasonsOf(registry, 'sitewide')).toContain('scope is "instance"');
  });

  it('不正なプラグインを除外しても、ほかのプラグインは登録する', () => {
    const registry = PluginRegistry.build([
      { id: 'Bad_ID', apiVersion: '0.1.0', scope: 'actor', extensions: {} },
      null,
      plugin({ id: 'good' }),
    ]);

    expect([...registry.plugins.keys()]).toEqual(['good']);
    expect(registry.rejections.map((rejection) => rejection.pluginId)).toEqual(['Bad_ID', '(unknown)']);
  });

  it('本体が知らない拡張点のキーを持つプラグインを除外して、ほかのプラグインは登録する', () => {
    const withScheduled = { ...plugin({ id: 'future' }), extensions: { routes: [route()], scheduled: [] } };

    const registry = PluginRegistry.build([withScheduled, plugin({ id: 'good' })]);

    expect([...registry.plugins.keys()]).toEqual(['good']);
    expect(reasonsOf(registry, 'future')).toContain('scheduled');
  });

  it('actorScoped は scope が actor のプラグインだけを返す', () => {
    const registry = PluginRegistry.build([plugin({ id: 'one' }), plugin({ id: 'two', scope: 'instance' })]);

    expect(PluginRegistry.actorScoped(registry).map((item) => item.id)).toEqual(['one']);
  });
});
