import {
  Accept,
  type Activity,
  Announce,
  Block,
  type Create,
  Delete,
  EmojiReact,
  Follow,
  Like,
  Reject,
  Undo,
  type Update,
} from '@fedify/vocab';
import { definePlugin, type PluginInboxActivityType } from '@iwasa-kosui/iori-plugin-api';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PluginInboxMessage } from '../../../plugin/pluginInboxMessage.ts';
import { PluginRegistry } from '../../../plugin/pluginRegistry.ts';
import { createPluginInboxDeliveryPorts } from '../../../runtime/pluginRuntime.ts';
import { createMastodonSeed, SEED_ORIGIN } from '../../d1/__tests__/mastodonSeed.ts';
import { createSqliteD1Fixture } from '../../d1/__tests__/sqliteFixture.ts';
import {
  PLUGIN_INBOX_ACTIVITY_MAX_BYTES,
  type PluginInboxDeliveryDeps,
  withPluginInboxDelivery,
} from './withPluginInboxDelivery.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
  vi.restoreAllMocks();
});

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const PUBLIC = 'https://www.w3.org/ns/activitystreams#Public';
const authorUri = 'https://remote.example/users/author';

const pluginOf = (id: string, scope: 'actor' | 'instance', types: readonly PluginInboxActivityType[] = ['Create']) =>
  definePlugin({
    id,
    apiVersion: '^0.1.0',
    scope,
    extensions: { activityPub: { inbox: [{ name: 'observe-posts', types, observe: () => undefined }] } },
  });

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  const seed = createMastodonSeed(fixture);
  const author = seed.addRemoteActor('author');
  const insertInstallation = (
    pluginId: string,
    columns: Readonly<{ enabled?: boolean; suspendedUntil?: number }> = {},
  ) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_installations(plugin_id, enabled, updated_at, consecutive_failures, suspended_until, settings) VALUES (?, ?, 0, 0, ?, \'{}\')',
    ).run(pluginId, columns.enabled === false ? 0 : 1, columns.suspendedUntil ?? null);
  const enableForActor = (pluginId: string, actorId: string, enabled = true) =>
    fixture.sqlite.prepare(
      'INSERT INTO plugin_actor_settings(plugin_id, actor_id, enabled, updated_at) VALUES (?, ?, ?, 0)',
    ).run(pluginId, actorId, enabled ? 1 : 0);
  return { fixture, seed, author, insertInstallation, enableForActor };
};

const createJson = (
  addressing: Readonly<Record<string, unknown>>,
  object: Readonly<Record<string, unknown>> = {},
  type: 'Create' | 'Update' = 'Create',
) => ({
  '@context': 'https://www.w3.org/ns/activitystreams',
  type,
  id: 'https://remote.example/activities/1',
  actor: authorUri,
  object: { type: 'Note', id: 'https://remote.example/notes/1', content: 'hello', ...object },
  ...addressing,
});

const activityOf = (
  json: Record<string, unknown> | Error | Promise<never>,
  getActor: () => Promise<unknown> = async () => ({ followersId: new URL(`${authorUri}/followers`) }),
): Create | Update =>
  ({
    id: new URL('https://remote.example/activities/1'),
    actorId: new URL(authorUri),
    getActor,
    toJsonLd: async () => {
      if (json instanceof Error) throw json;
      return json;
    },
  }) as unknown as Create;

const deliver = async (
  s: ReturnType<typeof setup>,
  registry: PluginRegistry,
  activity: Create | Update,
  onCreate: () => Promise<unknown> = async () => undefined,
  sendBatch: (messages: Iterable<{ body: PluginInboxMessage; contentType: 'json' }>) => Promise<unknown> = async () =>
    undefined,
  overrides: Partial<PluginInboxDeliveryDeps> = {},
  activityType: 'Create' | 'Update' = 'Create',
) => {
  const sent = vi.fn(sendBatch);
  const ctx = { recipient: null, getDocumentLoader: vi.fn(async () => vi.fn()) } as never;
  const result = await withPluginInboxDelivery(activityType, onCreate, {
    registry,
    origin: SEED_ORIGIN,
    ...createPluginInboxDeliveryPorts(s.fixture.db),
    queue: { sendBatch: sent },
    now: () => NOW,
    timeoutMs: 30_000,
    ...overrides,
  })(ctx, activity);
  const batches = sent.mock.calls.map(([messages]) => [...messages].map((message) => message.body));
  return { result, batches, bodies: batches.flat() };
};

const quiet = () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return { warn, error };
};

describe('Create の受信にプラグインの inbox ハンドラへの配送を足すラッパー', () => {
  it('元の onCreate が終わった後に、元の結果をそのまま返し、Activity をメッセージにして積む', async () => {
    quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);
    const json = createJson({ to: [PUBLIC] });
    const order: string[] = [];

    const { result, bodies } = await deliver(
      s,
      registry,
      activityOf(json),
      async () => {
        order.push('onCreate');
        return 'saved';
      },
      async () => {
        order.push('send');
      },
    );

    expect(result).toBe('saved');
    expect(order).toEqual(['onCreate', 'send']);
    expect(bodies).toEqual([{
      type: 'iori-plugin-inbox',
      pluginId: 'sitewide',
      handlerName: 'observe-posts',
      activityType: 'Create',
      activity: json,
      receivedAt: NOW,
    }]);
  });

  it('元の onCreate が失敗したら、何も積まず、元の例外をそのまま投げる', async () => {
    quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);
    const failure = new Error('retry me');
    const toJsonLd = vi.fn(async () => createJson({ to: [PUBLIC] }));

    const promise = deliver(
      s,
      registry,
      { ...activityOf(createJson({})), toJsonLd } as unknown as Create | Update,
      () => Promise.reject(failure),
    );

    await expect(promise).rejects.toBe(failure);
    expect(toJsonLd).not.toHaveBeenCalled();
  });

  it.each([
    ['積む処理が失敗', (): Promise<unknown> => Promise.reject(new Error('queue down')), createJson({ to: [PUBLIC] })],
    ['Activity の JSON-LD への変換が失敗', async () => undefined, new Error('cannot compact')],
  ])('配送で例外が起きても、%s した Create の元の結果を変えない', async (_name, sendBatch, json) => {
    const { error } = quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);

    const { result } = await deliver(s, registry, activityOf(json), async () => 'saved', sendBatch);

    expect(result).toBe('saved');
    expect(error).toHaveBeenCalledWith(
      'iori plugin inbox: delivery failed.',
      expect.objectContaining({ activityId: 'https://remote.example/activities/1' }),
    );
  });

  describe('scope が instance のプラグイン', () => {
    it.each([
      ['to に Public がある', createJson({ to: [PUBLIC] })],
      ['cc に Public がある', createJson({ to: [], cc: [PUBLIC] })],
      ['as:Public の短い形', createJson({ to: 'as:Public' })],
      ['Public の短い形', createJson({ cc: ['Public'] })],
      ['object だけが Public に宛てている', createJson({}, { to: [PUBLIC] })],
      ['Public が id を持つオブジェクトの形', createJson({ to: [{ id: PUBLIC }] })],
    ])('公開の Create（%s）に 1 通積む', async (_name, json) => {
      quiet();
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);

      const { bodies } = await deliver(s, registry, activityOf(json));

      expect(bodies.map((body) => [body.pluginId, body.actorId])).toEqual([['sitewide', undefined]]);
    });

    it('公開ではない Create（フォロワー限定・ダイレクト）には積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);

      const { batches } = await deliver(
        s,
        registry,
        activityOf(createJson({ to: [`${authorUri}/followers`], cc: [`${SEED_ORIGIN}/users/alice`] })),
      );

      expect(batches).toEqual([]);
    });

    it.each([
      ['インスタンスで無効', (s: ReturnType<typeof setup>) => s.insertInstallation('sitewide', { enabled: false })],
      ['停止中', (s: ReturnType<typeof setup>) => s.insertInstallation('sitewide', { suspendedUntil: NOW + 1 })],
    ])('%s のプラグインには積まない', async (_name, prepare) => {
      quiet();
      const s = setup();
      prepare(s);
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance'), pluginOf('other', 'instance')]);

      const { bodies } = await deliver(s, registry, activityOf(createJson({ to: [PUBLIC] })));

      expect(bodies.map((body) => body.pluginId)).toEqual(['other']);
    });
  });

  describe('scope が actor のプラグイン', () => {
    it('宛先のローカルアクターと投稿者をフォローしているローカルアクターのうち、有効にした人ごとに 1 通積み、重複させない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const carol = s.seed.addLocalActor('carol');
      const dave = s.seed.addLocalActor('dave');
      s.seed.addLocalActor('erin');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.seed.addFollow(carol.actorId, s.author.actorId);
      for (const actor of [alice, bob, dave]) s.enableForActor('personal', actor.actorId);
      s.enableForActor('personal', carol.actorId, false);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { bodies } = await deliver(
        s,
        registry,
        activityOf(createJson({
          to: [`${SEED_ORIGIN}/users/alice`, `${SEED_ORIGIN}/users/dave`],
          cc: [`${SEED_ORIGIN}/users/erin`, PUBLIC],
        })),
      );

      expect(bodies.map((body) => body.actorId).sort()).toEqual([alice.actorId, bob.actorId, dave.actorId].sort());
      expect(new Set(bodies.map((body) => body.pluginId))).toEqual(new Set(['personal']));
    });

    it('宛先でもフォロー関係でもないアクターには、有効にしていても積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { batches } = await deliver(s, registry, activityOf(createJson({ to: [PUBLIC] })));

      expect(batches).toEqual([]);
    });

    it('投稿者をブロックしているアクターには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.seed.addBlock(alice.userId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { bodies } = await deliver(s, registry, activityOf(createJson({ to: [PUBLIC] })));

      expect(bodies.map((body) => body.actorId)).toEqual([bob.actorId]);
    });

    it('フォロワーがいる投稿者からのダイレクトメッセージは、宛先のアクターだけに積み、フォロワーには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { bodies } = await deliver(s, registry, activityOf(createJson({ to: [`${SEED_ORIGIN}/users/alice`] })));

      expect(bodies.map((body) => body.actorId)).toEqual([alice.actorId]);
    });

    it('Create が Public でも、Note がダイレクトならフォロワーに積まず、インスタンスのプラグインにも積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor'), pluginOf('sitewide', 'instance')]);

      const { bodies } = await deliver(
        s,
        registry,
        activityOf(createJson({ to: [PUBLIC] }, { to: [`${SEED_ORIGIN}/users/alice`] })),
      );

      expect(bodies.map((body) => [body.pluginId, body.actorId])).toEqual([['personal', alice.actorId]]);
    });

    it('フォロワー限定の投稿は、投稿者のフォロワーに積む', async () => {
      quiet();
      const s = setup();
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { bodies } = await deliver(s, registry, activityOf(createJson({ to: [`${authorUri}/followers`] })));

      expect(bodies.map((body) => body.actorId)).toEqual([bob.actorId]);
    });

    it.each([
      ['投稿者の followersId が無い', async () => ({ followersId: null })],
      ['投稿者の取得が失敗する', () => Promise.reject(new Error('fetch failed'))],
    ])('%s ときは、フォロワー限定の投稿をフォロワーに積まず、宛先のアクターには積む', async (_name, getActor) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { bodies } = await deliver(
        s,
        registry,
        activityOf(
          createJson({ to: [`${authorUri}/followers`], cc: [`${SEED_ORIGIN}/users/alice`] }),
          getActor,
        ),
      );

      expect(bodies.map((body) => body.actorId)).toEqual([alice.actorId]);
    });

    it('宛先が多くても、D1 を引く回数は宛先の件数に比例しない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const recipients = [`${SEED_ORIGIN}/users/alice`];
      for (let index = 0; index < 60; index++) {
        s.seed.addLocalActor(`user${index}`);
        recipients.push(`${SEED_ORIGIN}/users/user${index}`);
      }
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);
      const ports = createPluginInboxDeliveryPorts(s.fixture.db);
      const byUri = vi.spyOn(ports.actorResolverByUri, 'resolve');
      const enabled = vi.spyOn(ports.enabledLocalActorsResolver, 'resolve');

      const { bodies } = await deliver(
        s,
        registry,
        activityOf(createJson({ to: recipients })),
        undefined,
        undefined,
        ports,
      );

      expect(bodies.map((body) => body.actorId)).toEqual([alice.actorId]);
      expect(enabled).toHaveBeenCalledTimes(1);
      expect(byUri).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['インスタンスで無効', (s: ReturnType<typeof setup>) => s.insertInstallation('personal', { enabled: false })],
      ['停止中', (s: ReturnType<typeof setup>) => s.insertInstallation('personal', { suspendedUntil: NOW + 1 })],
    ])('%s のプラグインには、アクターが有効にしていても積まない', async (_name, prepare) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      prepare(s);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { batches } = await deliver(s, registry, activityOf(createJson({ to: [PUBLIC] })));

      expect(batches).toEqual([]);
    });

    it('メッセージが 100 件を超えるときは、100 件ずつに分けて積む', async () => {
      quiet();
      const s = setup();
      for (let index = 0; index < 130; index++) {
        const follower = s.seed.addLocalActor(`user${index}`);
        s.seed.addFollow(follower.actorId, s.author.actorId);
        s.enableForActor('personal', follower.actorId);
      }
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { batches } = await deliver(s, registry, activityOf(createJson({ to: [PUBLIC] })));

      expect(batches.map((batch) => batch.length)).toEqual([100, 30]);
    });

    it('メッセージの JSON の合計が 200,000 バイトを超えないように、バイト数でも分けて積む', async () => {
      quiet();
      const s = setup();
      for (let index = 0; index < 7; index++) {
        const follower = s.seed.addLocalActor(`user${index}`);
        s.seed.addFollow(follower.actorId, s.author.actorId);
        s.enableForActor('personal', follower.actorId);
      }
      const registry = PluginRegistry.build([pluginOf('personal', 'actor')]);

      const { batches } = await deliver(
        s,
        registry,
        activityOf(createJson({ to: [PUBLIC] }, { content: 'x'.repeat(60_000) })),
      );

      expect(batches.map((batch) => batch.length)).toEqual([3, 3, 1]);
      for (const batch of batches) {
        expect(new TextEncoder().encode(JSON.stringify(batch)).byteLength).toBeLessThanOrEqual(200_000);
      }
    });
  });

  it('配送が 10 秒の上限を超えたら、警告を出して諦め、元の onCreate の結果は変えない', async () => {
    const { warn } = quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);
    const activity = {
      ...activityOf(createJson({ to: [PUBLIC] })),
      toJsonLd: () => new Promise(() => undefined),
    } as unknown as Create | Update;

    const { result, batches } = await deliver(s, registry, activity, async () => 'saved', undefined, {
      timeoutMs: 10,
    });

    expect(result).toBe('saved');
    expect(batches).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      'iori plugin inbox: delivery timed out, given up.',
      expect.objectContaining({ timeoutMs: 10 }),
    );
  });

  it('JSON が 100,000 バイトを超える Activity は、警告を出して積まない', async () => {
    const { warn } = quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);
    const huge = createJson({ to: [PUBLIC] }, { content: 'x'.repeat(PLUGIN_INBOX_ACTIVITY_MAX_BYTES) });

    const { batches } = await deliver(s, registry, activityOf(huge));

    expect(batches).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      'iori plugin inbox: the activity is too large, not delivered.',
      expect.objectContaining({ maxBytes: PLUGIN_INBOX_ACTIVITY_MAX_BYTES }),
    );
  });

  it('バイト数は文字数ではなく UTF-8 のバイト数で数える', async () => {
    quiet();
    const s = setup();
    const registry = PluginRegistry.build([pluginOf('sitewide', 'instance')]);
    const multibyte = createJson({ to: [PUBLIC] }, { content: 'あ'.repeat(40_000) });

    const { batches } = await deliver(s, registry, activityOf(multibyte));

    expect(JSON.stringify(multibyte).length).toBeLessThan(PLUGIN_INBOX_ACTIVITY_MAX_BYTES);
    expect(batches).toEqual([]);
  });

  describe('Update の受信', () => {
    const updateJson = (
      addressing: Readonly<Record<string, unknown>>,
      object: Readonly<Record<string, unknown>> = {},
    ) => createJson(addressing, object, 'Update');
    const deliverUpdate = (
      s: ReturnType<typeof setup>,
      registry: PluginRegistry,
      json: Record<string, unknown>,
    ) => deliver(s, registry, activityOf(json), undefined, undefined, {}, 'Update');

    it('Update を宣言したハンドラには、実際の種類 Update のメッセージを積む', async () => {
      quiet();
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', ['Create', 'Update'])]);
      const json = updateJson({ to: [PUBLIC] });

      const { bodies } = await deliverUpdate(s, registry, json);

      expect(bodies.map((body) => [body.pluginId, body.activityType, body.activity])).toEqual([
        ['sitewide', 'Update', json],
      ]);
    });

    it('Create だけを宣言したハンドラには、Update を積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([
        pluginOf('sitewide', 'instance'),
        pluginOf('personal', 'actor'),
        pluginOf('updates', 'instance', ['Update']),
      ]);

      const { bodies } = await deliverUpdate(
        s,
        registry,
        updateJson({ to: [PUBLIC, `${SEED_ORIGIN}/users/alice`] }),
      );

      expect(bodies.map((body) => body.pluginId)).toEqual(['updates']);
    });

    it('Update を宣言したハンドラに、Create は積まない', async () => {
      quiet();
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('updates', 'instance', ['Update'])]);

      const { batches } = await deliver(s, registry, activityOf(createJson({ to: [PUBLIC] })));

      expect(batches).toEqual([]);
    });

    it('instance スコープには、匿名に見える公開範囲の Update だけを積む', async () => {
      quiet();
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', ['Update'])]);

      const { batches } = await deliverUpdate(
        s,
        registry,
        updateJson({ to: [`${authorUri}/followers`], cc: [`${SEED_ORIGIN}/users/alice`] }),
      );

      expect(batches).toEqual([]);
    });

    it('actor スコープには、宛先のアクターと投稿者のフォロワーのうち、有効にしていてブロックしていない人に積む', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const carol = s.seed.addLocalActor('carol');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.seed.addFollow(carol.actorId, s.author.actorId);
      s.seed.addBlock(carol.userId, s.author.actorId);
      for (const actor of [alice, bob, carol]) s.enableForActor('personal', actor.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Update'])]);

      const { bodies } = await deliverUpdate(
        s,
        registry,
        updateJson({ to: [`${SEED_ORIGIN}/users/alice`], cc: [PUBLIC] }),
      );

      expect(bodies.map((body) => body.actorId).sort()).toEqual([alice.actorId, bob.actorId].sort());
    });

    it('フォロワー限定の Update は、投稿者のフォロワーに積み、宛先に無いアクターには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Update'])]);

      const { bodies } = await deliverUpdate(s, registry, updateJson({ to: [`${authorUri}/followers`] }));

      expect(bodies.map((body) => body.actorId)).toEqual([bob.actorId]);
    });

    it('Note 以外を object に持つ Update も、受け手の規則に従って積む', async () => {
      quiet();
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', ['Update'])]);

      const { bodies } = await deliverUpdate(
        s,
        registry,
        updateJson({ to: [PUBLIC] }, { type: 'Question', content: 'poll' }),
      );

      expect(bodies.map((body) => body.activityType)).toEqual(['Update']);
    });

    it('元の onUpdate が失敗したら、何も積まない', async () => {
      quiet();
      const s = setup();
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', ['Update'])]);
      const failure = new Error('retry me');

      const promise = deliver(
        s,
        registry,
        activityOf(updateJson({ to: [PUBLIC] })),
        () => Promise.reject(failure),
        undefined,
        {},
        'Update',
      );

      await expect(promise).rejects.toBe(failure);
    });
  });
});

describe('Create と Update 以外の受信にプラグインの inbox ハンドラへの配送を足すラッパー', () => {
  const REMOTE_ACTIVITY_ID = new URL('https://remote.example/activities/1');
  const author = new URL(authorUri);
  const localUri = (path: string) => new URL(`${SEED_ORIGIN}/${path}`);

  type Addressing = Readonly<{ to?: URL }>;
  type Kind = Readonly<{
    type: PluginInboxActivityType;
    targets: 'actor' | 'post';
    follows?: boolean;
    build: (target: URL, addressing: Addressing) => Activity;
  }>;

  const embedded = (id: string) => new URL(`https://remote.example/activities/${id}`);
  const kinds: readonly (readonly [string, Kind])[] = [
    ['Follow', {
      type: 'Follow',
      targets: 'actor',
      build: (target, addressing) =>
        new Follow({ id: REMOTE_ACTIVITY_ID, actor: author, object: target, ...addressing }),
    }],
    ['Accept', {
      type: 'Accept',
      targets: 'actor',
      follows: true,
      build: (target, addressing) =>
        new Accept({
          id: REMOTE_ACTIVITY_ID,
          actor: author,
          object: new Follow({ id: localUri('follows/1'), actor: target, object: author }),
          ...addressing,
        }),
    }],
    ['Reject', {
      type: 'Reject',
      targets: 'actor',
      follows: true,
      build: (target, addressing) =>
        new Reject({
          id: REMOTE_ACTIVITY_ID,
          actor: author,
          object: new Follow({ id: localUri('follows/1'), actor: target, object: author }),
          ...addressing,
        }),
    }],
    ['Undo（Follow の取り消し）', {
      type: 'Undo',
      targets: 'actor',
      build: (target, addressing) =>
        new Undo({
          id: REMOTE_ACTIVITY_ID,
          actor: author,
          object: new Follow({ id: embedded('follow-1'), actor: author, object: target }),
          ...addressing,
        }),
    }],
    ['Like', {
      type: 'Like',
      targets: 'post',
      build: (target, addressing) => new Like({ id: REMOTE_ACTIVITY_ID, actor: author, object: target, ...addressing }),
    }],
    ['EmojiReact', {
      type: 'EmojiReact',
      targets: 'post',
      build: (target, addressing) =>
        new EmojiReact({ id: REMOTE_ACTIVITY_ID, actor: author, object: target, ...addressing }),
    }],
    ['Announce', {
      type: 'Announce',
      targets: 'post',
      build: (target, addressing) =>
        new Announce({ id: REMOTE_ACTIVITY_ID, actor: author, object: target, ...addressing }),
    }],
    ['Undo（Like の取り消し）', {
      type: 'Undo',
      targets: 'post',
      build: (target, addressing) =>
        new Undo({
          id: REMOTE_ACTIVITY_ID,
          actor: author,
          object: new Like({ id: embedded('like-1'), actor: author, object: target }),
          ...addressing,
        }),
    }],
    ['Undo（EmojiReact の取り消し）', {
      type: 'Undo',
      targets: 'post',
      build: (target, addressing) =>
        new Undo({
          id: REMOTE_ACTIVITY_ID,
          actor: author,
          object: new EmojiReact({ id: embedded('react-1'), actor: author, object: target }),
          ...addressing,
        }),
    }],
    ['Undo（Announce の取り消し）', {
      type: 'Undo',
      targets: 'post',
      build: (target, addressing) =>
        new Undo({
          id: REMOTE_ACTIVITY_ID,
          actor: author,
          object: new Announce({ id: embedded('announce-1'), actor: author, object: target }),
          ...addressing,
        }),
    }],
  ];

  const parseUriOf = (uri: URL | null) => {
    if (uri === null || uri.origin !== SEED_ORIGIN) return null;
    const post = /^\/users\/([^/]+)\/posts\/([^/]+)$/.exec(uri.pathname);
    if (post !== null) return { type: 'object', values: { identifier: post[1], id: post[2] } };
    const actor = /^\/users\/([^/]+)$/.exec(uri.pathname);
    return actor === null ? null : { type: 'actor', identifier: actor[1] };
  };

  const deliverActivity = async (
    s: ReturnType<typeof setup>,
    registry: PluginRegistry,
    activityType: PluginInboxActivityType,
    activity: Activity,
    listener: () => Promise<unknown> = async () => undefined,
    getDocumentLoader: () => Promise<unknown> = async () => vi.fn(),
    overrides: Partial<PluginInboxDeliveryDeps> = {},
  ) => {
    const sent = vi.fn(async (_messages: Iterable<{ body: PluginInboxMessage; contentType: 'json' }>) => undefined);
    const ctx = { recipient: null, getDocumentLoader: vi.fn(getDocumentLoader), parseUri: vi.fn(parseUriOf) } as never;
    const result = await withPluginInboxDelivery(activityType, listener, {
      registry,
      origin: SEED_ORIGIN,
      ...createPluginInboxDeliveryPorts(s.fixture.db),
      queue: { sendBatch: sent },
      now: () => NOW,
      timeoutMs: 30_000,
      ...overrides,
    })(ctx, activity);
    const bodies = sent.mock.calls.flatMap(([messages]) => [...messages].map((message) => message.body));
    return { result, bodies };
  };

  const deliverKind = async (
    s: ReturnType<typeof setup>,
    kind: Kind,
    registry: PluginRegistry,
    target: URL,
    addressing: Addressing = {},
    listener?: () => Promise<unknown>,
  ) => {
    const activity = kind.build(target, addressing);
    const sent = vi.fn(async (_messages: Iterable<{ body: PluginInboxMessage; contentType: 'json' }>) => undefined);
    const ctx = {
      recipient: null,
      getDocumentLoader: vi.fn(async () => vi.fn()),
      parseUri: vi.fn(parseUriOf),
    } as never;
    await withPluginInboxDelivery(kind.type, listener ?? (async () => undefined), {
      registry,
      origin: SEED_ORIGIN,
      ...createPluginInboxDeliveryPorts(s.fixture.db),
      queue: { sendBatch: sent },
      now: () => NOW,
      timeoutMs: 30_000,
    })(ctx, activity);
    return sent.mock.calls.flatMap(([messages]) => [...messages].map((message) => message.body));
  };

  const targetOf = (
    s: ReturnType<typeof setup>,
    kind: Kind,
    owner: { actorId: string; userId: string; username: string },
    visibility = 'public',
  ) => {
    if (kind.follows === true) s.seed.addFollow(owner.actorId, s.author.actorId);
    return kind.targets === 'actor'
      ? localUri(`users/${owner.username}`)
      : new URL(s.seed.addLocalPost(owner, 1, { visibility }).uri);
  };

  describe.each(kinds)('%s', (_name, kind) => {
    it('対象のローカルのアクター（投稿なら投稿者）1人だけに、実際の種類のメッセージを積む', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.enableForActor('personal', alice.actorId);
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [kind.type])]);

      const bodies = await deliverKind(s, kind, registry, targetOf(s, kind, alice));

      expect(bodies.map((body) => [body.pluginId, body.activityType, body.actorId])).toEqual([
        ['personal', kind.type, alice.actorId],
      ]);
    });

    it('対象のアクターが有効にしていなければ積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.enableForActor('personal', bob.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [kind.type])]);

      const bodies = await deliverKind(s, kind, registry, targetOf(s, kind, alice));

      expect(bodies).toEqual([]);
    });

    it('対象がリモートのアクターか投稿なら、有効にしているアクターがいても積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [kind.type])]);
      const remoteTarget = kind.targets === 'actor'
        ? new URL('https://other.example/users/carol')
        : new URL(s.seed.addRemotePost(s.author, 1).uri);

      const bodies = await deliverKind(s, kind, registry, remoteTarget);

      expect(bodies).toEqual([]);
    });

    it('Activity の actor をブロックしているアクターには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addBlock(alice.userId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [kind.type])]);

      const bodies = await deliverKind(s, kind, registry, targetOf(s, kind, alice));

      expect(bodies).toEqual([]);
    });

    it('この種類を宣言していないハンドラには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([
        pluginOf('personal', 'actor', ['Create']),
        pluginOf('sitewide', 'instance', ['Update']),
      ]);

      const bodies = await deliverKind(s, kind, registry, targetOf(s, kind, alice), { to: new URL(PUBLIC) });

      expect(bodies).toEqual([]);
    });

    it('instance スコープには、匿名に見える宛先を持つ Activity だけを、アクターなしで積む', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', [kind.type])]);
      const target = targetOf(s, kind, alice);

      const visible = await deliverKind(s, kind, registry, target, { to: new URL(PUBLIC) });
      const withoutAddress = await deliverKind(s, kind, registry, target);
      const direct = await deliverKind(s, kind, registry, target, { to: localUri('users/alice') });

      expect(visible.map((body) => [body.pluginId, body.activityType, body.actorId])).toEqual([
        ['sitewide', kind.type, undefined],
      ]);
      expect(withoutAddress).toEqual([]);
      expect(direct).toEqual([]);
    });

    it('元の listener が失敗したら、何も積まず、元の例外をそのまま投げる', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [kind.type])]);
      const failure = new Error('retry me');

      const promise = deliverKind(s, kind, registry, targetOf(s, kind, alice), {}, () => Promise.reject(failure));

      await expect(promise).rejects.toBe(failure);
    });
  });

  it.each([
    ['インスタンスで無効', (s: ReturnType<typeof setup>) => s.insertInstallation('personal', { enabled: false })],
    ['停止中', (s: ReturnType<typeof setup>) => s.insertInstallation('personal', { suspendedUntil: NOW + 1 })],
  ])('%s のプラグインには、アクターが有効にしていても積まない', async (_name, prepare) => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    s.enableForActor('personal', alice.actorId);
    prepare(s);
    const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Follow'])]);
    const follow = new Follow({ id: REMOTE_ACTIVITY_ID, actor: author, object: localUri('users/alice') });

    const { bodies } = await deliverActivity(s, registry, 'Follow', follow);

    expect(bodies).toEqual([]);
  });

  it('ローカルの URI でも、存在しない投稿への Like は、積まない', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    s.enableForActor('personal', alice.actorId);
    const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Like'])]);
    const like = new Like({
      id: REMOTE_ACTIVITY_ID,
      actor: author,
      object: localUri('users/alice/posts/00000000-0000-4000-8000-999999999999'),
    });

    const { bodies } = await deliverActivity(s, registry, 'Like', like);

    expect(bodies).toEqual([]);
  });

  it('Undo で取り消した Like の投稿は残っているので、Like の記録が消えた後でも投稿者に積む', async () => {
    quiet();
    const s = setup();
    const alice = s.seed.addLocalActor('alice');
    const post = s.seed.addLocalPost(alice, 1);
    s.seed.addLike(s.author.actorId, post.postId);
    s.enableForActor('personal', alice.actorId);
    const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Undo'])]);
    const undo = new Undo({
      id: REMOTE_ACTIVITY_ID,
      actor: author,
      object: new Like({ id: embedded('like-1'), actor: author, object: new URL(post.uri) }),
    });
    const removeLike = async () => {
      s.fixture.sqlite.prepare('DELETE FROM likes').run();
    };

    const { bodies } = await deliverActivity(s, registry, 'Undo', undo, removeLike);

    expect(bodies.map((body) => [body.activityType, body.actorId])).toEqual([['Undo', alice.actorId]]);
  });

  describe('宛先が Public でも、対象の投稿が匿名に見えないときの instance スコープ', () => {
    const postKinds = kinds.filter(([, kind]) => kind.targets === 'post');

    it.each(postKinds.flatMap(([name, kind]) => [[name, kind, 'private'], [name, kind, 'direct']] as const))(
      '%s は、対象のローカルの投稿が %s なら、instance スコープに積まず、投稿者の actor スコープには積む',
      async (_name, kind, visibility) => {
        quiet();
        const s = setup();
        const alice = s.seed.addLocalActor('alice');
        s.enableForActor('personal', alice.actorId);
        const registry = PluginRegistry.build([
          pluginOf('sitewide', 'instance', [kind.type]),
          pluginOf('personal', 'actor', [kind.type]),
        ]);

        const bodies = await deliverKind(s, kind, registry, targetOf(s, kind, alice, visibility), {
          to: new URL(PUBLIC),
        });

        expect(bodies.map((body) => [body.pluginId, body.actorId])).toEqual([['personal', alice.actorId]]);
      },
    );

    it.each(postKinds)('%s は、対象のローカルの投稿が未収載なら、instance スコープに積む', async (_name, kind) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', [kind.type])]);

      const bodies = await deliverKind(s, kind, registry, targetOf(s, kind, alice, 'unlisted'), {
        to: new URL(PUBLIC),
      });

      expect(bodies.map((body) => body.pluginId)).toEqual(['sitewide']);
    });

    it.each(postKinds)(
      '%s は、対象がリモートの投稿なら、Activity の宛先だけで instance スコープに積む',
      async (_name, kind) => {
        quiet();
        const s = setup();
        const registry = PluginRegistry.build([pluginOf('sitewide', 'instance', [kind.type])]);
        const remotePost = new URL(s.seed.addRemotePost(s.author, 1).uri);

        const bodies = await deliverKind(s, kind, registry, remotePost, { to: new URL(PUBLIC) });

        expect(bodies.map((body) => body.pluginId)).toEqual(['sitewide']);
      },
    );
  });

  describe('Accept と Reject の受け手の検証', () => {
    const acceptLike = [
      ['Accept', (object: Follow) => new Accept({ id: REMOTE_ACTIVITY_ID, actor: author, object })],
      ['Reject', (object: Follow) => new Reject({ id: REMOTE_ACTIVITY_ID, actor: author, object })],
    ] as const;
    const followOf = (actor: URL, object: URL) => new Follow({ id: localUri('follows/1'), actor, object });

    it.each(acceptLike)(
      'コアの listener が follows の行を消しても、%s を、listener の前に求めた受け手に積む',
      async (name, build) => {
        quiet();
        const s = setup();
        const alice = s.seed.addLocalActor('alice');
        s.seed.addFollow(alice.actorId, s.author.actorId);
        s.enableForActor('personal', alice.actorId);
        const registry = PluginRegistry.build([pluginOf('personal', 'actor', [name])]);
        const removeFollows = async () => {
          s.fixture.sqlite.prepare('DELETE FROM follows').run();
        };

        const { bodies } = await deliverActivity(
          s,
          registry,
          name,
          build(followOf(localUri('users/alice'), author)),
          removeFollows,
        );

        expect(bodies.map((body) => [body.activityType, body.actorId])).toEqual([[name, alice.actorId]]);
      },
    );

    it('listener の前の受け手の解決が失敗しても、listener は実行し、受け手なしとして積まない', async () => {
      const { warn } = quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Reject'])]);
      const listener = vi.fn(async () => 'rejected');
      const failing = { resolve: () => Promise.reject(new Error('db down')) } as never;

      const { result, bodies } = await deliverActivity(
        s,
        registry,
        'Reject',
        new Reject({ id: REMOTE_ACTIVITY_ID, actor: author, object: followOf(localUri('users/alice'), author) }),
        listener,
        undefined,
        { followResolver: failing },
      );

      expect(result).toBe('rejected');
      expect(listener).toHaveBeenCalledOnce();
      expect(bodies).toEqual([]);
      expect(warn).toHaveBeenCalledWith(
        'iori plugin inbox: failed to resolve the target before the listener, the target skipped.',
        expect.objectContaining({ activityId: REMOTE_ACTIVITY_ID.href }),
      );
    });

    it('listener の前の受け手の解決が打ち切り時間を超えても、listener は実行する', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Reject'])]);
      const listener = vi.fn(async () => 'rejected');

      const { result, bodies } = await deliverActivity(
        s,
        registry,
        'Reject',
        new Reject({ id: REMOTE_ACTIVITY_ID, actor: author, object: followOf(localUri('users/alice'), author) }),
        listener,
        () => new Promise(() => undefined),
        { timeoutMs: 10 },
      );

      expect(result).toBe('rejected');
      expect(listener).toHaveBeenCalledOnce();
      expect(bodies).toEqual([]);
    });

    it('この種類を宣言したハンドラが無いときは、listener の前に受け手を解決しない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Create'])]);
      const ports = createPluginInboxDeliveryPorts(s.fixture.db);
      const follows = vi.spyOn(ports.followResolver, 'resolve');
      const actors = vi.spyOn(ports.actorResolverByUri, 'resolve');
      const getDocumentLoader = vi.fn(async () => vi.fn());
      const listener = vi.fn(async () => undefined);

      await deliverActivity(
        s,
        registry,
        'Reject',
        new Reject({ id: REMOTE_ACTIVITY_ID, actor: author, object: followOf(localUri('users/alice'), author) }),
        listener,
        getDocumentLoader,
        ports,
      );

      expect(listener).toHaveBeenCalledOnce();
      expect(getDocumentLoader).not.toHaveBeenCalled();
      expect(follows).not.toHaveBeenCalled();
      expect(actors).not.toHaveBeenCalled();
    });

    it.each(acceptLike)('%s の object の Follow が別のアクターへのフォローなら、積まない', async (name, build) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [name])]);

      const { bodies } = await deliverActivity(
        s,
        registry,
        name,
        build(followOf(localUri('users/alice'), new URL('https://other.example/users/carol'))),
      );

      expect(bodies).toEqual([]);
    });

    it.each(acceptLike)('%s の送り主へのフォローの行が無ければ、積まない', async (name, build) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [name])]);

      const { bodies } = await deliverActivity(s, registry, name, build(followOf(localUri('users/alice'), author)));

      expect(bodies).toEqual([]);
    });

    it.each(acceptLike)('%s の送り主への別のフォローの行だけがあるときは、積まない', async (name, build) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const other = s.seed.addRemoteActor('other');
      s.seed.addFollow(alice.actorId, other.actorId);
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [name])]);

      const { bodies } = await deliverActivity(s, registry, name, build(followOf(localUri('users/alice'), author)));

      expect(bodies).toEqual([]);
    });

    it.each(
      [
        ['Accept', () => new Accept({ id: REMOTE_ACTIVITY_ID, actor: author, object: localUri('follows/1') })],
        ['Reject', () => new Reject({ id: REMOTE_ACTIVITY_ID, actor: author, object: localUri('follows/1') })],
      ] as const,
    )('%s の object がローカルの URI だけなら、取得せずに積まない', async (name, build) => {
      const { warn } = quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', [name])]);
      const loader = vi.fn();

      const { bodies } = await deliverActivity(s, registry, name, build(), undefined, async () => loader);

      expect(bodies).toEqual([]);
      expect(loader).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('Undo の受け手の検証', () => {
    const other = new URL('https://other.example/users/mallory');
    const alicePostUri = (s: ReturnType<typeof setup>, owner: { actorId: string; userId: string; username: string }) =>
      new URL(s.seed.addLocalPost(owner, 1).uri);

    it.each(
      [
        [
          'Follow',
          (_postUri: URL) => new Follow({ id: embedded('o-1'), actor: other, object: localUri('users/alice') }),
        ],
        ['Like', (postUri: URL) => new Like({ id: embedded('o-1'), actor: other, object: postUri })],
        ['EmojiReact', (postUri: URL) => new EmojiReact({ id: embedded('o-1'), actor: other, object: postUri })],
        ['Announce', (postUri: URL) => new Announce({ id: embedded('o-1'), actor: other, object: postUri })],
      ] as const,
    )('Undo の送り主と違うアクターの %s を取り消す Undo は、積まない', async (_name, build) => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Undo'])]);
      const undo = new Undo({ id: REMOTE_ACTIVITY_ID, actor: author, object: build(alicePostUri(s, alice)) });

      const { bodies } = await deliverActivity(s, registry, 'Undo', undo);

      expect(bodies).toEqual([]);
    });

    it('Block の取り消しは、対象のローカルのアクターがいても、積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Undo'])]);
      const undo = new Undo({
        id: REMOTE_ACTIVITY_ID,
        actor: author,
        object: new Block({ id: embedded('block-1'), actor: author, object: localUri('users/alice') }),
      });

      const { bodies } = await deliverActivity(s, registry, 'Undo', undo);

      expect(bodies).toEqual([]);
    });
  });

  describe('object が URI だけの Accept と Undo', () => {
    it.each(
      [
        ['Accept', () => new Accept({ id: REMOTE_ACTIVITY_ID, actor: author, object: embedded('follow-1') })],
        ['Undo', () => new Undo({ id: REMOTE_ACTIVITY_ID, actor: author, object: embedded('follow-1') })],
      ] as const,
    )('%s の object の取得が失敗したら、警告を出して受け手なしとして扱い、積まない', async (name, build) => {
      const { warn } = quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Accept', 'Undo'])]);

      const { bodies } = await deliverActivity(s, registry, name, build(), undefined, async () => async () => {
        throw new Error('fetch failed');
      });

      expect(bodies).toEqual([]);
      expect(warn).toHaveBeenCalledWith(
        'iori plugin inbox: failed to resolve the object of the activity, the target skipped.',
        expect.objectContaining({ activityId: REMOTE_ACTIVITY_ID.href }),
      );
    });
  });
});

describe('Delete の受信にプラグインの inbox ハンドラへの配送を足すラッパー', () => {
  const DELETE_ACTIVITY_ID = new URL('https://remote.example/activities/delete-1');
  const localActorUri = (username: string) => `${SEED_ORIGIN}/users/${username}`;

  const deleteOf = (objectUri: string, senderUri = authorUri, addressing: Readonly<{ to?: URL }> = {}) =>
    new Delete({ id: DELETE_ACTIVITY_ID, actor: new URL(senderUri), object: new URL(objectUri), ...addressing });

  const deliverDelete = async (
    s: ReturnType<typeof setup>,
    registry: PluginRegistry,
    activity: Delete,
    listener: () => Promise<unknown> = async () => undefined,
    overrides: Partial<PluginInboxDeliveryDeps> = {},
  ) => {
    const sent = vi.fn(async (_messages: Iterable<{ body: PluginInboxMessage; contentType: 'json' }>) => undefined);
    const ctx = {
      recipient: null,
      getDocumentLoader: vi.fn(async () => vi.fn()),
      parseUri: vi.fn(() => null),
    } as never;
    const result = await withPluginInboxDelivery('Delete', listener, {
      registry,
      origin: SEED_ORIGIN,
      ...createPluginInboxDeliveryPorts(s.fixture.db),
      queue: { sendBatch: sent },
      now: () => NOW,
      timeoutMs: 30_000,
      ...overrides,
    })(ctx, activity);
    const bodies = sent.mock.calls.flatMap(([messages]) => [...messages].map((message) => message.body));
    return { result, bodies };
  };

  const actorScoped = (s: ReturnType<typeof setup>, ...actorIds: readonly string[]) => {
    for (const actorId of actorIds) s.enableForActor('personal', actorId);
    return PluginRegistry.build([pluginOf('personal', 'actor', ['Delete'])]);
  };

  describe('scope が actor のプラグイン', () => {
    it('宛先に載ったローカルのアクターと投稿者のローカルのフォロワーの和集合に、1 人 1 通ずつ積む', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const carol = s.seed.addLocalActor('carol');
      const dave = s.seed.addLocalActor('dave');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.seed.addFollow(bob.actorId, s.author.actorId);
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'public',
        recipientActorUris: [localActorUri('alice'), localActorUri('carol')],
      });
      const registry = actorScoped(s, alice.actorId, bob.actorId, carol.actorId, dave.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri));

      expect(bodies.map((body) => [body.activityType, body.actorId]).sort()).toEqual(
        [
          ['Delete', alice.actorId],
          ['Delete', bob.actorId],
          ['Delete', carol.actorId],
        ].sort(),
      );
    });

    it.each(['unlisted', 'private'])('%s の投稿の Delete は、投稿者のフォロワーにも積む', async (visibility) => {
      quiet();
      const s = setup();
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      const post = s.seed.addRemotePost(s.author, 1, { visibility });
      const registry = actorScoped(s, bob.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri));

      expect(bodies.map((body) => body.actorId)).toEqual([bob.actorId]);
    });

    it('ダイレクトの投稿の Delete は、宛先のアクターだけに積み、フォロワーには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'direct',
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = actorScoped(s, alice.actorId, bob.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri, authorUri, { to: new URL(PUBLIC) }));

      expect(bodies.map((body) => body.actorId)).toEqual([alice.actorId]);
    });

    it('Delete の Activity の宛先ではなく、保存した投稿の宛先で受け手を決める', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'direct',
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = actorScoped(s, alice.actorId, bob.actorId);

      const { bodies } = await deliverDelete(
        s,
        registry,
        deleteOf(post.uri, authorUri, { to: new URL(localActorUri('bob')) }),
      );

      expect(bodies.map((body) => body.actorId)).toEqual([alice.actorId]);
    });

    it('公開範囲が null の投稿の Delete は、宛先に載ったアクターだけに積み、フォロワーには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: null,
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = actorScoped(s, alice.actorId, bob.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri));

      expect(bodies.map((body) => body.actorId)).toEqual([alice.actorId]);
    });

    it('送り主が投稿者と一致しない Delete は、積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addRemoteActor('other');
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'public',
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = actorScoped(s, alice.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri, 'https://remote.example/users/other'));

      expect(bodies).toEqual([]);
    });

    it('DB に無い投稿の Delete は、積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const registry = actorScoped(s, alice.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf('https://remote.example/notes/unknown'));

      expect(bodies).toEqual([]);
    });

    it('アクターの Delete は、積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      const registry = actorScoped(s, alice.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(authorUri));

      expect(bodies).toEqual([]);
    });

    it('ローカルの投稿の Delete は、積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      const local = s.seed.addLocalPost(alice, 1);
      const registry = actorScoped(s, alice.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(local.uri));

      expect(bodies).toEqual([]);
    });

    it('投稿者をブロックしているアクターには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(alice.actorId, s.author.actorId);
      s.seed.addFollow(bob.actorId, s.author.actorId);
      s.seed.addBlock(alice.userId, s.author.actorId);
      const post = s.seed.addRemotePost(s.author, 1, { visibility: 'public' });
      const registry = actorScoped(s, alice.actorId, bob.actorId);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri));

      expect(bodies.map((body) => body.actorId)).toEqual([bob.actorId]);
    });

    it('types に Delete を選んでいないプラグインには積まない', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      s.enableForActor('personal', alice.actorId);
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'public',
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = PluginRegistry.build([pluginOf('personal', 'actor', ['Create', 'Like'])]);

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri));

      expect(bodies).toEqual([]);
    });

    it('listener が投稿と宛先の行を消した後でも、listener の前に求めた受け手に積む', async () => {
      quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const bob = s.seed.addLocalActor('bob');
      s.seed.addFollow(bob.actorId, s.author.actorId);
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'public',
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = actorScoped(s, alice.actorId, bob.actorId);
      const removePost = async () => {
        s.fixture.sqlite.prepare('DELETE FROM remote_post_recipients').run();
        s.fixture.sqlite.prepare('DELETE FROM remote_posts').run();
        s.fixture.sqlite.prepare('DELETE FROM posts').run();
      };

      const { bodies } = await deliverDelete(s, registry, deleteOf(post.uri), removePost);

      expect(bodies.map((body) => body.actorId).sort()).toEqual([alice.actorId, bob.actorId].sort());
    });

    it('キューへの積み込みが失敗しても、listener は実行し、その結果を返す', async () => {
      const { error } = quiet();
      const s = setup();
      const alice = s.seed.addLocalActor('alice');
      const post = s.seed.addRemotePost(s.author, 1, {
        visibility: 'public',
        recipientActorUris: [localActorUri('alice')],
      });
      const registry = actorScoped(s, alice.actorId);
      const listener = vi.fn(async () => 'deleted');
      const queue = { sendBatch: () => Promise.reject(new Error('queue down')) };

      const { result } = await deliverDelete(s, registry, deleteOf(post.uri), listener, { queue });

      expect(result).toBe('deleted');
      expect(listener).toHaveBeenCalledOnce();
      expect(error).toHaveBeenCalledWith(
        'iori plugin inbox: delivery failed.',
        expect.objectContaining({ activityId: DELETE_ACTIVITY_ID.href }),
      );
    });
  });

  describe('scope が instance のプラグイン', () => {
    const sitewide = PluginRegistry.build([pluginOf('sitewide', 'instance', ['Delete'])]);

    it.each(['public', 'unlisted'])('DB の投稿が %s なら、アクターなしで積む', async (visibility) => {
      quiet();
      const s = setup();
      const post = s.seed.addRemotePost(s.author, 1, { visibility });

      const { bodies } = await deliverDelete(s, sitewide, deleteOf(post.uri));

      expect(bodies.map((body) => [body.pluginId, body.activityType, body.actorId])).toEqual([
        ['sitewide', 'Delete', undefined],
      ]);
    });

    it.each(['private', 'direct'])('DB の投稿が %s なら、積まない', async (visibility) => {
      quiet();
      const s = setup();
      const post = s.seed.addRemotePost(s.author, 1, { visibility });

      const { bodies } = await deliverDelete(s, sitewide, deleteOf(post.uri));

      expect(bodies).toEqual([]);
    });

    it('DB の投稿の公開範囲が null なら、積まない', async () => {
      quiet();
      const s = setup();
      const post = s.seed.addRemotePost(s.author, 1, { visibility: null });

      const { bodies } = await deliverDelete(s, sitewide, deleteOf(post.uri));

      expect(bodies).toEqual([]);
    });

    it('Delete の to に Public があっても、DB の投稿が private なら積まない', async () => {
      quiet();
      const s = setup();
      const post = s.seed.addRemotePost(s.author, 1, { visibility: 'private' });

      const { bodies } = await deliverDelete(s, sitewide, deleteOf(post.uri, authorUri, { to: new URL(PUBLIC) }));

      expect(bodies).toEqual([]);
    });

    it('Delete に宛先が無くても、DB の投稿が public なら積む', async () => {
      quiet();
      const s = setup();
      const post = s.seed.addRemotePost(s.author, 1, { visibility: 'public' });

      const { bodies } = await deliverDelete(s, sitewide, deleteOf(post.uri));

      expect(bodies).toHaveLength(1);
    });

    it('送り主が投稿者と一致しないときと、投稿が DB に無いときは、積まない', async () => {
      quiet();
      const s = setup();
      s.seed.addRemoteActor('other');
      const post = s.seed.addRemotePost(s.author, 1, { visibility: 'public' });

      const mismatched = await deliverDelete(
        s,
        sitewide,
        deleteOf(post.uri, 'https://remote.example/users/other', { to: new URL(PUBLIC) }),
      );
      const missing = await deliverDelete(
        s,
        sitewide,
        deleteOf('https://remote.example/notes/unknown', authorUri, { to: new URL(PUBLIC) }),
      );

      expect(mismatched.bodies).toEqual([]);
      expect(missing.bodies).toEqual([]);
    });
  });
});
