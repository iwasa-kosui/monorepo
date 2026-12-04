import type { Create, Update } from '@fedify/vocab';
import { definePlugin } from '@iwasa-kosui/iori-plugin-api';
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

const pluginOf = (id: string, scope: 'actor' | 'instance', types: readonly ('Create' | 'Update')[] = ['Create']) =>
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
