import { describe, expect, it } from 'vitest';

import { checkPluginDeclaration, defineConfig, definePlugin } from './definePlugin.js';

const route = { method: 'GET', path: '/ping', auth: 'public', handle: () => new Response('pong') } as const;
const task = { name: 'sync-feeds', slot: 'everyMinute', run: () => undefined } as const;
const valid = { id: 'sample-plugin', apiVersion: '^0.1.0', scope: 'actor', extensions: { routes: [route] } } as const;

describe('definePlugin', () => {
  it('正しい宣言は、そのまま返す', () => {
    expect(definePlugin(valid)).toBe(valid);
  });

  it('scheduled を宣言した宣言を受け付ける', () => {
    const declared = {
      ...valid,
      extensions: { scheduled: [task, { ...task, name: 'sweep', slot: 'every3Hours', perActor: true }] },
    } as const;

    expect(() => definePlugin(declared)).not.toThrow();
  });

  it('hourly と、時を指定した daily を宣言した宣言を受け付ける', () => {
    const declared = {
      ...valid,
      extensions: {
        scheduled: [
          { ...task, name: 'hourly-sync', slot: 'hourly' },
          { ...task, name: 'morning', slot: 'daily', hour: 0 },
          { ...task, name: 'evening', slot: 'daily', hour: 23, perActor: true },
        ],
      },
    } as const;

    expect(() => definePlugin(declared)).not.toThrow();
  });

  it('routes を省いた宣言も受け付ける', () => {
    expect(() => definePlugin({ ...valid, extensions: {} })).not.toThrow();
  });

  it.each([
    ['id が大文字を含む', { ...valid, id: 'Sample' }],
    ['id の先頭がハイフン', { ...valid, id: '-sample' }],
    ['id の末尾がハイフン', { ...valid, id: 'sample-' }],
    ['id にハイフンが連続する', { ...valid, id: 'sa--mple' }],
    ['id にアンダースコアを含む', { ...valid, id: 'sa_mple' }],
    ['id が空', { ...valid, id: '' }],
    ['apiVersion が範囲ではなく版', { ...valid, apiVersion: '0.1.0' }],
    ['apiVersion が ~ の範囲', { ...valid, apiVersion: '~0.1.0' }],
    ['scope が未知の値', { ...valid, scope: 'global' }],
    ['route の method が未知の値', { ...valid, extensions: { routes: [{ ...route, method: 'TRACE' }] } }],
    ['route の auth が未知の値', { ...valid, extensions: { routes: [{ ...route, auth: 'user' }] } }],
    ['route の handle が関数ではない', { ...valid, extensions: { routes: [{ ...route, handle: 'x' }] } }],
    ['本体が知らない拡張点のキーを持つ', { ...valid, extensions: { routes: [route], unknownExtension: [] } }],
    ['scheduled の slot が未知の値', { ...valid, extensions: { scheduled: [{ ...task, slot: 'yearly' }] } }],
    ['daily で hour が無い', { ...valid, extensions: { scheduled: [{ ...task, slot: 'daily' }] } }],
    ['daily の hour が 24', { ...valid, extensions: { scheduled: [{ ...task, slot: 'daily', hour: 24 }] } }],
    ['daily の hour が負', { ...valid, extensions: { scheduled: [{ ...task, slot: 'daily', hour: -1 }] } }],
    ['daily の hour が整数ではない', { ...valid, extensions: { scheduled: [{ ...task, slot: 'daily', hour: 1.5 }] } }],
    ['daily の hour が文字列', { ...valid, extensions: { scheduled: [{ ...task, slot: 'daily', hour: '3' }] } }],
    ['hourly に hour を書く', { ...valid, extensions: { scheduled: [{ ...task, slot: 'hourly', hour: 3 }] } }],
    ['everyMinute に hour を書く', { ...valid, extensions: { scheduled: [{ ...task, hour: 3 }] } }],
    ['scheduled の name が大文字を含む', { ...valid, extensions: { scheduled: [{ ...task, name: 'Sync' }] } }],
    ['scheduled の name にアンダースコアを含む', {
      ...valid,
      extensions: { scheduled: [{ ...task, name: 'sync_feeds' }] },
    }],
    ['scheduled の name が空', { ...valid, extensions: { scheduled: [{ ...task, name: '' }] } }],
    ['宣言に未知の項目がある', { ...valid, version: '1.0.0' }],
    ['route に未知の項目がある', { ...valid, extensions: { routes: [{ ...route, middleware: [] }] } }],
  ])('不正な宣言を例外にする: %s', (_name, input) => {
    expect(() => definePlugin(input as never)).toThrow('Invalid plugin declaration');
  });

  it('checkPluginDeclaration は、例外にせず理由を返す', () => {
    const checked = checkPluginDeclaration({ ...valid, id: 'Sample' });

    expect(checked.ok).toBe(false);
    expect(!checked.ok && checked.issues[0]).toContain('id');
  });

  it('checkPluginDeclaration は、未知の拡張点のキーを理由にして返す', () => {
    const checked = checkPluginDeclaration({ ...valid, extensions: { unknownExtension: [] } });

    expect(checked.ok).toBe(false);
    expect(!checked.ok && checked.issues.join('\n')).toContain('unknownExtension');
  });
});

describe('defineConfig', () => {
  it('列挙したプラグインを保つ', () => {
    const plugin = definePlugin(valid);

    expect(defineConfig({ plugins: [plugin] }).plugins).toEqual([plugin]);
  });
});
