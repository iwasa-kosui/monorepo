import { alias, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import z from 'zod/v4';

import {
  checkPluginDeclaration,
  chunkInsertRows,
  defineConfig,
  defineEventHandler,
  definePlugin,
  type PluginActor,
  PluginDbError,
  pluginDbErrorOf,
  PluginFetchError,
  type PluginInboxActivityType,
  type PluginInboxContext,
  pluginInstanceSecretEnvName,
  type PluginPost,
  type PluginRouteContext,
  type PluginScheduledContext,
  pluginTablePrefix,
} from './definePlugin.js';
import { checkPluginSettingsSchema } from './settingsSchema.js';

const route = { method: 'GET', path: '/ping', auth: 'public', handle: () => new Response('pong') } as const;
const task = { name: 'sync-feeds', slot: 'everyMinute', run: () => undefined } as const;
const inboxHandler = { name: 'observe-posts', types: ['Create'], observe: () => undefined } as const;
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

describe('activityPub.inbox の宣言', () => {
  const declaredWith = (inbox: unknown) => ({ ...valid, extensions: { activityPub: { inbox } } });

  it('Create を受け取る inbox ハンドラを宣言した宣言を受け付ける', () => {
    expect(() => definePlugin(declaredWith([inboxHandler, { ...inboxHandler, name: 'second' }]) as never)).not
      .toThrow();
  });

  it('Update だけ、または Create と Update の両方を受け取る inbox ハンドラを宣言した宣言を受け付ける', () => {
    const declared = declaredWith([
      { ...inboxHandler, name: 'updates', types: ['Update'] },
      { ...inboxHandler, name: 'both', types: ['Create', 'Update'] },
    ]);

    expect(() => definePlugin(declared as never)).not.toThrow();
  });

  it.each(['Follow', 'Accept', 'Reject', 'Undo', 'Like', 'EmojiReact', 'Announce'])(
    '%s を受け取る inbox ハンドラを宣言した宣言を受け付ける',
    (type) => {
      expect(() => definePlugin(declaredWith([{ ...inboxHandler, types: [type] }]) as never)).not.toThrow();
    },
  );

  it('inbox を省いた activityPub も受け付ける', () => {
    expect(() => definePlugin({ ...valid, extensions: { activityPub: {} } })).not.toThrow();
  });

  it.each([
    ['types が空', [{ ...inboxHandler, types: [] }]],
    ['types が未対応の種類 Delete', [{ ...inboxHandler, types: ['Delete'] }]],
    ['types が未対応の種類 Block', [{ ...inboxHandler, types: ['Block'] }]],
    ['types に未対応の種類が混じる', [{ ...inboxHandler, types: ['Create', 'Block'] }]],
    ['types に同じ型が重複する', [{ ...inboxHandler, types: ['Create', 'Create'] }]],
    ['types に Update が重複する', [{ ...inboxHandler, types: ['Update', 'Update'] }]],
    ['types に Like が重複する', [{ ...inboxHandler, types: ['Like', 'Like'] }]],
    ['types が無い', [{ name: 'observe-posts', observe: () => undefined }]],
    ['observe が関数ではない', [{ ...inboxHandler, observe: 'x' }]],
    ['observe が無い', [{ name: 'observe-posts', types: ['Create'] }]],
    ['name が大文字を含む', [{ ...inboxHandler, name: 'Observe' }]],
    ['name が空', [{ ...inboxHandler, name: '' }]],
    ['ハンドラに未知の項目がある', [{ ...inboxHandler, filter: () => true }]],
    ['inbox が配列ではない', inboxHandler],
  ])('不正な inbox の宣言を例外にする: %s', (_name, inbox) => {
    expect(() => definePlugin(declaredWith(inbox) as never)).toThrow('Invalid plugin declaration');
  });

  it('activityPub に未知の拡張点のキーがあると例外にする', () => {
    expect(() => definePlugin({ ...valid, extensions: { activityPub: { outbox: [] } } } as never)).toThrow(
      'Invalid plugin declaration',
    );
  });

  it('observe の ctx.settings と ctx.secrets の型は、宣言から導かれる', () => {
    definePlugin({
      ...valid,
      secrets: { instance: ['API_KEY'] },
      settings: { instance: z.object({ limit: z.number() }) },
      extensions: {
        activityPub: {
          inbox: [{
            ...inboxHandler,
            observe: async (activity, ctx) => {
              expectTypeOf(activity).toEqualTypeOf<Readonly<Record<string, unknown>>>();
              expectTypeOf(ctx.settings.instance.limit).toEqualTypeOf<number>();
              expectTypeOf(ctx.secrets.get).parameter(0).toEqualTypeOf<'API_KEY'>();
              expectTypeOf(ctx.activityType).toEqualTypeOf<'Create'>();
              expectTypeOf(ctx.receivedAt).toEqualTypeOf<Date>();
              await ctx.secrets.get('API_KEY');
            },
          }],
        },
      },
    });
  });
});

describe('activityPub.inbox の ctx.activityType の型', () => {
  it('宣言した types の要素型に絞られ、型引数を書かない PluginInboxContext は対応するすべての種類を受ける', () => {
    definePlugin({
      ...valid,
      extensions: {
        activityPub: {
          inbox: [{
            name: 'creates',
            types: ['Create'],
            observe: (_activity, ctx) => {
              expectTypeOf(ctx.activityType).toEqualTypeOf<'Create'>();
            },
          }],
        },
      },
    });
    definePlugin({
      ...valid,
      extensions: {
        activityPub: {
          inbox: [{
            name: 'updates',
            types: ['Update'],
            observe: (_activity, ctx) => {
              expectTypeOf(ctx.activityType).toEqualTypeOf<'Update'>();
            },
          }],
        },
      },
    });
    definePlugin({
      ...valid,
      extensions: {
        activityPub: {
          inbox: [{
            name: 'both',
            types: ['Create', 'Update'],
            observe: (_activity, ctx) => {
              expectTypeOf(ctx.activityType).toEqualTypeOf<'Create' | 'Update'>();
            },
          }],
        },
      },
    });
    definePlugin({
      ...valid,
      extensions: {
        activityPub: {
          inbox: [{
            name: 'reactions',
            types: ['Like', 'EmojiReact', 'Announce'],
            observe: (_activity, ctx) => {
              expectTypeOf(ctx.activityType).toEqualTypeOf<'Like' | 'EmojiReact' | 'Announce'>();
            },
          }],
        },
      },
    });
    expectTypeOf<PluginInboxContext['activityType']>().toEqualTypeOf<PluginInboxActivityType>();
  });
});

describe('events の宣言', () => {
  const eventHandler = { name: 'on-post', events: ['post.created'], handle: async () => undefined } as const;
  const declaredWith = (events: unknown) => ({ ...valid, extensions: { events } });

  it('post.created を購読するハンドラを宣言した宣言を受け付ける', () => {
    expect(() => definePlugin(declaredWith([eventHandler, { ...eventHandler, name: 'second' }]) as never)).not
      .toThrow();
  });

  it('post.updated と post.deleted を購読するハンドラを宣言した宣言を受け付ける', () => {
    expect(() =>
      definePlugin(
        declaredWith([{ ...eventHandler, events: ['post.created', 'post.updated', 'post.deleted'] }]) as never,
      )
    ).not.toThrow();
  });

  it('like.localLikeCreated と repost.repostCreated を購読するハンドラを宣言した宣言を受け付ける', () => {
    expect(() =>
      definePlugin(
        declaredWith([{ ...eventHandler, events: ['like.localLikeCreated', 'repost.repostCreated'] }]) as never,
      )
    ).not.toThrow();
  });

  it('like.localLikeDeleted と repost.repostDeleted を購読するハンドラを宣言した宣言を受け付ける', () => {
    expect(() =>
      definePlugin(
        declaredWith([{ ...eventHandler, events: ['like.localLikeDeleted', 'repost.repostDeleted'] }]) as never,
      )
    ).not.toThrow();
  });

  it.each([
    ['events が空', [{ ...eventHandler, events: [] }]],
    ['カタログに無いイベント名', [{ ...eventHandler, events: ['post.remotePostCreated'] }]],
    ['カタログに無いイベント名が混じる', [{ ...eventHandler, events: ['post.created', 'follow.followAccepted'] }]],
    ['同じイベント名が重複する', [{ ...eventHandler, events: ['post.created', 'post.created'] }]],
    ['events が無い', [{ name: 'on-post', handle: async () => undefined }]],
    ['handle が関数ではない', [{ ...eventHandler, handle: 'x' }]],
    ['handle が無い', [{ name: 'on-post', events: ['post.created'] }]],
    ['name が大文字を含む', [{ ...eventHandler, name: 'OnPost' }]],
    ['name が空', [{ ...eventHandler, name: '' }]],
    ['ハンドラに未知の項目がある', [{ ...eventHandler, filter: () => true }]],
    ['ハンドラ名が重複する', [eventHandler, eventHandler]],
    ['events が配列ではない', eventHandler],
  ])('不正な events の宣言を例外にする: %s', (_name, events) => {
    expect(() => definePlugin(declaredWith(events) as never)).toThrow('Invalid plugin declaration');
  });

  it('ハンドラ名の重複を、重複した名前と位置を示して返す', () => {
    const checked = checkPluginDeclaration(declaredWith([eventHandler, eventHandler]));

    expect(!checked.ok && checked.issues).toEqual([
      'extensions.events.1.name: event handler name "on-post" is declared more than once',
    ]);
  });

  it('handle の event と ctx の型は、宣言から導かれる', () => {
    definePlugin({
      ...valid,
      secrets: { actor: ['API_KEY'] },
      settings: { actor: z.object({ limit: z.number() }) },
      extensions: {
        events: [{
          ...eventHandler,
          handle: async (event, ctx) => {
            expectTypeOf(event.name).toEqualTypeOf<'post.created'>();
            expectTypeOf(event.occurredAt).toEqualTypeOf<string>();
            expectTypeOf(event.post.content).toEqualTypeOf<string>();
            expectTypeOf(ctx.settings.actor?.limit).toEqualTypeOf<number | undefined>();
            expectTypeOf(ctx.secrets.get).parameter(0).toEqualTypeOf<'API_KEY'>();
            await ctx.secrets.get('API_KEY');
          },
        }],
      },
    });
  });

  it('post.deleted だけを購読するハンドラの event は、投稿の本体を持たず、投稿の ID と投稿者と公開範囲を持つ', () => {
    definePlugin({
      ...valid,
      extensions: {
        events: [{
          name: 'on-delete',
          events: ['post.deleted'],
          handle: async (event) => {
            expectTypeOf(event.name).toEqualTypeOf<'post.deleted'>();
            expectTypeOf(event.postId).toEqualTypeOf<string>();
            expectTypeOf(event.actorId).toEqualTypeOf<string>();
            expectTypeOf(event.visibility).toEqualTypeOf<PluginPost['visibility']>();
            expectTypeOf(event).not.toHaveProperty('post');
          },
        }],
      },
    });
  });

  it('post.deleted だけを購読するハンドラが event.post を読むと、型エラーになる', () => {
    definePlugin({
      ...valid,
      extensions: {
        events: [{
          name: 'on-delete',
          events: ['post.deleted'],
          handle: async (event) => {
            // @ts-expect-error post.deleted には post が無い
            void event.post;
          },
        }],
      },
    });
  });

  it('複数のイベントを購読するハンドラの event は、name で絞り込める', () => {
    definePlugin({
      ...valid,
      extensions: {
        events: [{
          name: 'on-post',
          events: ['post.created', 'post.updated', 'post.deleted'],
          handle: async (event) => {
            if (event.name === 'post.deleted') expectTypeOf(event.postId).toEqualTypeOf<string>();
            else expectTypeOf(event.post.content).toEqualTypeOf<string>();
          },
        }],
      },
    });
  });
});

describe('defineEventHandler', () => {
  it('post.created だけを購読するハンドラの event は、post.deleted を含まない', () => {
    defineEventHandler({
      name: 'on-created',
      events: ['post.created'],
      handle: async (event) => {
        expectTypeOf(event.name).toEqualTypeOf<'post.created'>();
        expectTypeOf(event.post.content).toEqualTypeOf<string>();
        expectTypeOf(event).not.toHaveProperty('postId');
      },
    });
  });

  it('post.deleted だけを購読するハンドラが event.post を読むと、型エラーになる', () => {
    defineEventHandler({
      name: 'on-deleted',
      events: ['post.deleted'],
      handle: async (event) => {
        // @ts-expect-error post.deleted には post が無い
        void event.post;
      },
    });
  });

  it('like.localLikeCreated と repost.repostCreated のハンドラの event は、投稿の本体だけを持つ', () => {
    defineEventHandler({
      name: 'on-like',
      events: ['like.localLikeCreated', 'repost.repostCreated'],
      handle: async (event) => {
        expectTypeOf(event.name).toEqualTypeOf<'like.localLikeCreated' | 'repost.repostCreated'>();
        expectTypeOf(event.post).toEqualTypeOf<PluginPost>();
        expectTypeOf(event).not.toHaveProperty('actorId');
        expectTypeOf(event).not.toHaveProperty('likeId');
      },
    });
  });

  it('like.localLikeDeleted と repost.repostDeleted のハンドラの event は、投稿の ID だけを持つ', () => {
    defineEventHandler({
      name: 'on-undo',
      events: ['like.localLikeDeleted', 'repost.repostDeleted'],
      handle: async (event) => {
        expectTypeOf(event.name).toEqualTypeOf<'like.localLikeDeleted' | 'repost.repostDeleted'>();
        expectTypeOf(event.postId).toEqualTypeOf<string>();
        expectTypeOf(event).not.toHaveProperty('actorId');
        expectTypeOf(event).not.toHaveProperty('likeId');
        expectTypeOf(event).not.toHaveProperty('repostId');
      },
    });
  });

  it('like.localLikeDeleted と repost.repostDeleted のハンドラが event.post を読むと、型エラーになる', () => {
    defineEventHandler({
      name: 'on-undo',
      events: ['like.localLikeDeleted', 'repost.repostDeleted'],
      handle: async (event) => {
        // @ts-expect-error 取り消しのイベントには post が無い
        void event.post;
      },
    });
  });

  it('like.receivedLikeCreated と repost.receivedRepostCreated のハンドラの event は、投稿の本体と反応したアクターを持つ', () => {
    defineEventHandler({
      name: 'on-remote-reaction',
      events: ['like.receivedLikeCreated', 'repost.receivedRepostCreated'],
      handle: async (event) => {
        expectTypeOf(event.name).toEqualTypeOf<'like.receivedLikeCreated' | 'repost.receivedRepostCreated'>();
        expectTypeOf(event.post).toEqualTypeOf<PluginPost>();
        expectTypeOf(event.actor).toEqualTypeOf<PluginActor>();
        expectTypeOf(event).not.toHaveProperty('postId');
      },
    });
  });

  it('like.receivedLikeDeleted と repost.receivedRepostDeleted のハンドラの event は、投稿の ID と反応したアクターを持つ', () => {
    defineEventHandler({
      name: 'on-remote-undo',
      events: ['like.receivedLikeDeleted', 'repost.receivedRepostDeleted'],
      handle: async (event) => {
        expectTypeOf(event.name).toEqualTypeOf<'like.receivedLikeDeleted' | 'repost.receivedRepostDeleted'>();
        expectTypeOf(event.postId).toEqualTypeOf<string>();
        expectTypeOf(event.actor).toEqualTypeOf<PluginActor>();
        expectTypeOf(event).not.toHaveProperty('post');
      },
    });
  });

  it('like.receivedLikeDeleted と repost.receivedRepostDeleted のハンドラが event.post を読むと、型エラーになる', () => {
    defineEventHandler({
      name: 'on-remote-undo',
      events: ['like.receivedLikeDeleted', 'repost.receivedRepostDeleted'],
      handle: async (event) => {
        // @ts-expect-error 取り消しのイベントには post が無い
        void event.post;
      },
    });
  });

  it('フォローの7つのイベント名のハンドラの event は、相手のアクターだけを持つ', () => {
    defineEventHandler({
      name: 'on-follow',
      events: [
        'follow.localFollowRequested',
        'follow.receivedFollowRequested',
        'follow.localFollowAccepted',
        'follow.receivedFollowAccepted',
        'follow.receivedFollowRejected',
        'follow.localFollowUndone',
        'follow.receivedFollowUndone',
      ],
      handle: async (event) => {
        expectTypeOf(event.actor).toEqualTypeOf<PluginActor>();
        expectTypeOf(event).not.toHaveProperty('post');
        expectTypeOf(event).not.toHaveProperty('followerId');
      },
    });
  });

  it('フォローのイベント名を events に宣言した definePlugin を受け付ける', () => {
    const followed = defineEventHandler({
      name: 'on-follow',
      events: ['follow.localFollowRequested', 'follow.receivedFollowRejected'],
      handle: async () => undefined,
    });

    expect(() => definePlugin({ ...valid, extensions: { events: [followed] } })).not.toThrow();
  });

  it('events に書いた名前が違う複数のハンドラを、definePlugin に並べて渡せる', () => {
    const created = defineEventHandler({ name: 'on-created', events: ['post.created'], handle: async () => undefined });
    const deleted = defineEventHandler({ name: 'on-deleted', events: ['post.deleted'], handle: async () => undefined });
    const liked = defineEventHandler({
      name: 'on-liked',
      events: ['like.localLikeCreated'],
      handle: async () => undefined,
    });

    expect(() => definePlugin({ ...valid, extensions: { events: [created, deleted, liked] } })).not.toThrow();
  });

  it('definePlugin に直接並べた書き方も、そのまま通る', () => {
    expect(() =>
      definePlugin({
        ...valid,
        extensions: {
          events: [
            { name: 'on-created', events: ['post.created'], handle: async () => undefined },
            { name: 'on-liked', events: ['like.localLikeCreated'], handle: async () => undefined },
          ],
        },
      })
    ).not.toThrow();
  });
});

describe('設定の宣言', () => {
  const instance = z.object({
    title: z.string().min(1).max(20).default('hello').describe('表示名'),
    limit: z.number().int().min(1).max(10),
    enabled: z.boolean().default(false),
    tags: z.array(z.string()).max(3).optional(),
    mode: z.enum(['fast', 'slow']),
    contact: z.string().email().optional(),
  });
  const actor = z.object({ nickname: z.string().optional() });

  it('インスタンスの設定とアクターの設定を宣言した宣言を受け付ける', () => {
    expect(() => definePlugin({ ...valid, settings: { instance, actor } })).not.toThrow();
  });

  it('scope が instance のプラグインも、インスタンスの設定だけなら宣言できる', () => {
    expect(() => definePlugin({ ...valid, scope: 'instance', settings: { instance } })).not.toThrow();
  });

  it.each([
    ['scope が instance で、アクターの設定を宣言する', { ...valid, scope: 'instance', settings: { actor } }],
    ['入れ子の object', { ...valid, settings: { instance: z.object({ nested: z.object({ a: z.string() }) }) } }],
    ['union', { ...valid, settings: { instance: z.object({ value: z.union([z.string(), z.number()]) }) } }],
    ['nullable', { ...valid, settings: { instance: z.object({ value: z.string().nullable() }) } }],
    ['record', { ...valid, settings: { instance: z.object({ value: z.record(z.string(), z.string()) }) } }],
    ['数値の配列', { ...valid, settings: { instance: z.object({ value: z.array(z.number()) }) } }],
    ['配列の配列', { ...valid, settings: { instance: z.object({ value: z.array(z.array(z.string())) }) } }],
    ['transform', { ...valid, settings: { instance: z.object({ value: z.string().transform((v) => v.length) }) } }],
    ['日付', { ...valid, settings: { instance: z.object({ value: z.date() }) } }],
    ['リテラル', { ...valid, settings: { instance: z.object({ value: z.literal('x') }) } }],
    ['object ではないスキーマ', { ...valid, settings: { instance: z.string() } }],
    ['zod のスキーマではない値', { ...valid, settings: { instance: { type: 'object', properties: {} } } }],
    ['未知のキー', { ...valid, settings: { instance, secrets: instance } }],
  ])('不正な設定の宣言を例外にする: %s', (_name, input) => {
    expect(() => definePlugin(input as never)).toThrow('Invalid plugin declaration');
  });

  it('checkPluginDeclaration は、アクターの設定を宣言できない理由を返す', () => {
    const checked = checkPluginDeclaration({ ...valid, scope: 'instance', settings: { actor } });

    expect(!checked.ok && checked.issues.join('\n')).toContain('settings.actor');
  });

  it('ctx.settings の型は、宣言したスキーマから導かれる', () => {
    definePlugin({
      ...valid,
      settings: { instance, actor },
      extensions: {
        routes: [{
          ...route,
          handle: (_request, ctx) => {
            expectTypeOf(ctx.settings.instance.title).toEqualTypeOf<string>();
            expectTypeOf(ctx.settings.instance.tags).toEqualTypeOf<string[] | undefined>();
            expectTypeOf(ctx.settings.instance.mode).toEqualTypeOf<'fast' | 'slow'>();
            expectTypeOf(ctx.settings.actor?.nickname).toEqualTypeOf<string | undefined>();
            return new Response('ok');
          },
        }],
        scheduled: [{
          ...task,
          run: (ctx) => {
            expectTypeOf(ctx.settings.instance.limit).toEqualTypeOf<number>();
          },
        }],
      },
    });
  });
});

describe('秘密値の宣言', () => {
  it('インスタンスの秘密値とアクターの秘密値を宣言した宣言を受け付ける', () => {
    const declared = { ...valid, secrets: { instance: ['API_KEY'], actor: ['USER_TOKEN2', 'A'] } } as const;

    expect(() => definePlugin(declared)).not.toThrow();
  });

  it('scope が instance のプラグインも、インスタンスの秘密値だけなら宣言できる', () => {
    expect(() => definePlugin({ ...valid, scope: 'instance', secrets: { instance: ['API_KEY'] } })).not.toThrow();
  });

  it.each([
    ['小文字を含む名前', { instance: ['apiKey'] }],
    ['空の名前', { instance: [''] }],
    ['先頭のアンダースコア', { instance: ['_KEY'] }],
    ['末尾のアンダースコア', { actor: ['KEY_'] }],
    ['連続するアンダースコア', { actor: ['A__B'] }],
    ['ハイフンを含む名前', { instance: ['API-KEY'] }],
    ['同じ配列内の重複', { instance: ['KEY', 'KEY'] }],
    ['instance と actor の間の重複', { instance: ['KEY'], actor: ['KEY'] }],
    ['未知のキー', { instance: ['KEY'], user: ['OTHER'] }],
  ])('不正な秘密値の宣言を例外にする: %s', (_name, secrets) => {
    expect(() => definePlugin({ ...valid, secrets } as never)).toThrow('Invalid plugin declaration');
  });

  it('scope が instance のプラグインがアクターの秘密値を宣言すると、理由を返す', () => {
    const checked = checkPluginDeclaration({ ...valid, scope: 'instance', secrets: { actor: ['KEY'] } });

    expect(!checked.ok && checked.issues.join('\n')).toContain('secrets.actor');
  });

  it('Workers の secret の名前は、プラグインの id を大文字にしてハイフンを置き換える', () => {
    expect(pluginInstanceSecretEnvName('feed-reader', 'API_KEY')).toBe('PLUGIN_FEED_READER__API_KEY');
    expect(pluginInstanceSecretEnvName('sample', 'TOKEN')).toBe('PLUGIN_SAMPLE__TOKEN');
  });

  it('ctx.secrets.get の引数は、宣言した名前の合併になる', () => {
    definePlugin({
      ...valid,
      secrets: { instance: ['API_KEY'], actor: ['USER_TOKEN'] },
      extensions: {
        routes: [{
          ...route,
          handle: async (_request, ctx) => {
            expectTypeOf(ctx.secrets.get).parameter(0).toEqualTypeOf<'API_KEY' | 'USER_TOKEN'>();
            expectTypeOf(ctx.secrets.get('API_KEY')).toEqualTypeOf<Promise<string | undefined>>();
            await ctx.secrets.get('USER_TOKEN');
            return new Response('ok');
          },
        }],
        scheduled: [{
          ...task,
          run: async (ctx) => {
            expectTypeOf(ctx.secrets.get).parameter(0).toEqualTypeOf<'API_KEY' | 'USER_TOKEN'>();
            await ctx.secrets.get('API_KEY');
          },
        }],
      },
    });
  });

  it('秘密値を宣言しないプラグインの ctx.secrets.get は、名前を受け付けない', () => {
    definePlugin({
      ...valid,
      extensions: {
        routes: [{
          ...route,
          handle: (_request, ctx) => {
            expectTypeOf(ctx.secrets.get).parameter(0).toEqualTypeOf<never>();
            return new Response('ok');
          },
        }],
      },
    });
  });
});

describe('移行ファイルの宣言', () => {
  it('相対パスと絶対パスの移行ファイルのディレクトリを受け付ける', () => {
    expect(() => definePlugin({ ...valid, migrations: './migrations' })).not.toThrow();
    expect(() => definePlugin({ ...valid, migrations: '/opt/plugins/sample/migrations' })).not.toThrow();
  });

  it('空文字の移行ファイルのディレクトリを例外にする', () => {
    expect(() => definePlugin({ ...valid, migrations: '' })).toThrow('Invalid plugin declaration');
  });

  it('文字列以外の移行ファイルのディレクトリを例外にする', () => {
    expect(() => definePlugin({ ...valid, migrations: ['./migrations'] } as never)).toThrow(
      'Invalid plugin declaration',
    );
  });

  it('テーブルの接頭辞は、id のハイフンを置き換えて二重のアンダースコアで終わる', () => {
    expect(pluginTablePrefix('feed-reader').endsWith('__')).toBe(true);
    expect(pluginTablePrefix('feed-reader')).not.toContain('-');
  });

  it('ハイフンの位置が違う id は、接頭辞が他方の接頭辞の内側に入らない', () => {
    const a = pluginTablePrefix('a');
    const ab = pluginTablePrefix('a-b');

    expect(ab.startsWith(a)).toBe(false);
    expect(a.startsWith(ab)).toBe(false);
  });

  it('本体のテーブルの名前は、どの id の接頭辞にも入らない', () => {
    expect(pluginTablePrefix('actor') + 'settings').not.toBe('plugin_actor_settings');
    expect('plugin_actor_settings'.startsWith(pluginTablePrefix('actor'))).toBe(false);
    expect('plugin_installations'.startsWith(pluginTablePrefix('installations'))).toBe(false);
  });
});

describe('capabilities の宣言', () => {
  it('fetch を宣言した宣言と、capabilities を宣言しない宣言を受け付ける', () => {
    expect(() => definePlugin({ ...valid, capabilities: ['fetch'] })).not.toThrow();
    expect(() => definePlugin({ ...valid, capabilities: ['core.read'] })).not.toThrow();
    expect(() => definePlugin({ ...valid, capabilities: [] })).not.toThrow();
    expect(() => definePlugin(valid)).not.toThrow();
  });

  it('未知の capability を例外にする', () => {
    expect(() => definePlugin({ ...valid, capabilities: ['ai'] } as never)).toThrow('Invalid plugin declaration');
  });

  it('同じ capability の重複を例外にする', () => {
    expect(() => definePlugin({ ...valid, capabilities: ['fetch', 'fetch'] })).toThrow(
      'capabilities must not contain the same capability more than once',
    );
  });

  it('配列以外の capabilities を例外にする', () => {
    expect(() => definePlugin({ ...valid, capabilities: 'fetch' } as never)).toThrow('Invalid plugin declaration');
  });
});

describe('ctx.fetch の型', () => {
  it('route、scheduled、inbox の ctx が、同じ形の fetch を持つ', () => {
    expectTypeOf<PluginRouteContext['fetch']>().toEqualTypeOf<PluginScheduledContext['fetch']>();
    expectTypeOf<PluginRouteContext['fetch']>().toEqualTypeOf<PluginInboxContext['fetch']>();
  });

  it('PluginFetchError は reason を持ち、Error として扱える', () => {
    const error = new PluginFetchError('limit_exceeded', 'too many calls');

    expect(error).toBeInstanceOf(Error);
    expect(error.reason).toBe('limit_exceeded');
    expect(error.name).toBe('PluginFetchError');
  });
});

describe('db の宣言', () => {
  const notes = sqliteTable('plugin_sample_plugin__notes', { id: integer('id').primaryKey(), body: text('body') });
  const declared = { ...valid, capabilities: ['db'], schema: { notes } } as const;

  it('接頭辞で始まるテーブルを持つ schema と db の宣言を受け付ける', () => {
    expect(() => definePlugin(declared)).not.toThrow();
  });

  it('プラグインの接頭辞で始まらないテーブル名を、本体のテーブルを指さないように拒否する', () => {
    const users = sqliteTable('users', { id: integer('id').primaryKey() });

    expect(() => definePlugin({ ...declared, schema: { users } })).toThrow('must start with "plugin_sample_plugin__"');
  });

  it('別のプラグインの接頭辞で始まるテーブル名を拒否する', () => {
    const other = sqliteTable('plugin_other__notes', { id: integer('id').primaryKey() });

    expect(() => definePlugin({ ...declared, schema: { other } })).toThrow('must start with "plugin_sample_plugin__"');
  });

  it('接頭辞付きの別名を付けた本体のテーブルを拒否する', () => {
    const users = sqliteTable('users', { id: integer('id').primaryKey() });
    const aliased = alias(users, 'plugin_sample_plugin__users');

    expect(() => definePlugin({ ...declared, schema: { aliased } } as never)).toThrow(
      'schema entries must be drizzle tables, not aliases',
    );
  });

  it('db を宣言せずに schema だけを宣言した宣言を拒否する', () => {
    expect(() => definePlugin({ ...valid, schema: { notes } })).toThrow('must declare the "db" capability');
  });

  it('テーブルでない値を schema に置いた宣言を拒否する', () => {
    expect(() => definePlugin({ ...declared, schema: { notes: {} } } as never)).toThrow(
      'schema entries must be drizzle tables',
    );
  });

  it('schema のテーブルを、route の ctx.db から参照できる型にする', () => {
    definePlugin({
      ...declared,
      extensions: {
        routes: [{
          method: 'GET',
          path: '/notes',
          auth: 'public',
          handle: (_request, ctx) => {
            expectTypeOf(ctx.db.query).toHaveProperty('notes');
            return new Response('ok');
          },
        }],
      },
    });
  });
});

describe('chunkInsertRows', () => {
  const notes = sqliteTable('plugin_sample_plugin__notes', {
    id: integer('id').primaryKey(),
    body: text('body'),
    createdAt: integer('created_at'),
  });
  const rows = (count: number) => Array.from({ length: count }, (_, id) => ({ id, body: `note ${id}` }));

  it('1 文の束縛が 100 個以下になるように、列数で割った行数ごとに分ける', () => {
    const chunks = chunkInsertRows(notes, rows(70));

    expect(chunks.map((chunk) => chunk.length)).toEqual([33, 33, 4]);
    expect(chunks.flat()).toEqual(rows(70));
  });

  it('100 行以下でも列が多ければ分け、行が無ければ空にする', () => {
    expect(chunkInsertRows(notes, rows(33))).toHaveLength(1);
    expect(chunkInsertRows(notes, rows(34))).toHaveLength(2);
    expect(chunkInsertRows(notes, [])).toEqual([]);
  });

  it('列が 100 を超えるテーブルでも、1 行ずつに分けて終わる', () => {
    const wide = sqliteTable(
      'plugin_sample_plugin__wide',
      Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`c${index}`, integer(`c${index}`)])),
    );

    expect(chunkInsertRows(wide, [{}, {}, {}]).map((chunk) => chunk.length)).toEqual([1, 1, 1]);
  });
});

describe('checkPluginSettingsSchema', () => {
  it('画面に描画できる項目を、既定値を必須にしない JSON Schema に変換する', () => {
    const checked = checkPluginSettingsSchema(z.object({
      title: z.string().min(1).max(20).default('hello').describe('表示名'),
      limit: z.number().int().min(1).max(10),
      enabled: z.boolean().default(false),
      tags: z.array(z.string()).max(3).optional(),
      mode: z.enum(['fast', 'slow']),
    }));

    expect(checked).toEqual({
      ok: true,
      jsonSchema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          title: { default: 'hello', description: '表示名', type: 'string', minLength: 1, maxLength: 20 },
          limit: { type: 'integer', minimum: 1, maximum: 10 },
          enabled: { default: false, type: 'boolean' },
          tags: { maxItems: 3, type: 'array', items: { type: 'string' } },
          mode: { type: 'string', enum: ['fast', 'slow'] },
        },
        required: ['limit', 'mode'],
      },
    });
  });

  it('format と pattern を持つ文字列を受け付ける', () => {
    const checked = checkPluginSettingsSchema(z.object({ url: z.string().url(), code: z.string().regex(/^a/) }));

    expect(checked.ok).toBe(true);
  });

  it('positive() や lt() が出す排他的な下限と上限を持つ数値を受け付ける', () => {
    const checked = checkPluginSettingsSchema(z.object({ rate: z.number().positive(), cap: z.number().lt(10) }));

    expect(checked.ok).toBe(true);
  });

  it('拒否するときは、項目名つきの理由を返す', () => {
    const checked = checkPluginSettingsSchema(z.object({ nested: z.object({ a: z.string() }) }));

    expect(!checked.ok && checked.issues.join('\n')).toContain('nested');
  });

  it('上限を決めない object を拒否する', () => {
    expect(checkPluginSettingsSchema(z.looseObject({ a: z.string() })).ok).toBe(false);
  });
});

describe('defineConfig', () => {
  it('列挙したプラグインを保つ', () => {
    const plugin = definePlugin(valid);

    expect(defineConfig({ plugins: [plugin] }).plugins).toEqual([plugin]);
  });
});

describe('pluginDbErrorOf', () => {
  const dbError = new PluginDbError('limit_exceeded', 'too many statements');

  it('PluginDbError そのものを返す', () => {
    expect(pluginDbErrorOf(dbError)).toBe(dbError);
  });

  it('cause が PluginDbError の例外から、その cause を返す', () => {
    expect(pluginDbErrorOf(new Error('Failed query', { cause: dbError }))).toBe(dbError);
  });

  it('PluginDbError でも、cause が PluginDbError の例外でもない値は undefined にする', () => {
    expect(pluginDbErrorOf(new Error('other', { cause: new Error('inner') }))).toBeUndefined();
    expect(pluginDbErrorOf('text')).toBeUndefined();
  });
});
