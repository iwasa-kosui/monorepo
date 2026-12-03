import { RA } from '@iwasa-kosui/result';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSqliteD1Fixture } from '../../adaptor/d1/__tests__/sqliteFixture.ts';
import { createD1DigestTopicEmbeddedStore } from '../../adaptor/d1/digestTopic/digestTopicEmbeddedStore.ts';
import { createD1DigestTopicsResolverByUserId } from '../../adaptor/d1/digestTopic/digestTopicsResolverByUserId.ts';
import { Instant } from '../../domain/instant/instant.ts';
import { UserId } from '../../domain/user/userId.ts';
import type { TextEmbedder } from '../../ports/textEmbedder.ts';
import { createStubEmbedder } from '../../testing/aiStubs.ts';
import { EmbedPendingDigestTopicsUseCase } from '../embedPendingDigestTopics.ts';
import { INTEREST_EMBEDDING_MODEL } from '../helper/embedInterestSources.ts';

const NOW = Instant.orThrow(Date.UTC(2026, 11, 5, 12));
const USER_ID = UserId.orThrow('00000000-0000-4000-8000-000000000001');

const setup = (options: { textEmbedder?: TextEmbedder | null } = {}) => {
  const { sqlite, db } = createSqliteD1Fixture();
  sqlite.prepare('INSERT INTO users(userId,username) VALUES (?,?)').run(USER_ID, 'kosui');
  const stub = createStubEmbedder(1024);
  const build = (textEmbedder: TextEmbedder | undefined) =>
    EmbedPendingDigestTopicsUseCase.create({
      digestTopicsResolverByUserId: createD1DigestTopicsResolverByUserId(db),
      digestTopicEmbeddedStore: createD1DigestTopicEmbeddedStore(db),
      textEmbedder,
      now: () => NOW,
    });
  const embed = build(options.textEmbedder === null ? undefined : options.textEmbedder ?? stub.embedder);
  const seedTopic = (topicKey: string, sortOrder: number, embedded = false) => {
    sqlite.prepare(
      'INSERT INTO digest_topics(userId,topicKey,name,description,sortOrder,enabled,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?)',
    ).run(USER_ID, topicKey, `${topicKey} の名前`, `${topicKey} の説明`, sortOrder, 1, 1_000, 1_000);
    if (embedded) {
      sqlite.prepare('UPDATE digest_topics SET embedding = ?, embeddedAt = ? WHERE topicKey = ?')
        .run(new Uint8Array(4096), 1_000, topicKey);
    }
  };
  const rows = () =>
    sqlite.prepare(
      'SELECT topicKey, embeddedAt, length(embedding) AS bytes FROM digest_topics WHERE userId = ? ORDER BY sortOrder',
    ).all(USER_ID) as Array<{ topicKey: string; embeddedAt: number | null; bytes: number | null }>;
  return { stub, embed, build, seedTopic, rows };
};

afterEach(() => vi.restoreAllMocks());

describe('EmbedPendingDigestTopics', () => {
  it('embedding が NULL の topic だけを「name: description」で 1 回だけ embed して保存し、embed 済みの topic は変えない', async () => {
    const { stub, embed, seedTopic, rows } = setup();
    seedTopic('a', 0);
    seedTopic('b', 1, true);
    seedTopic('c', 2);

    const result = await embed.run({ userId: USER_ID });

    expect(result).toMatchObject({ ok: true, val: { embedded: 2 } });
    expect(stub.calls).toHaveLength(1);
    expect(stub.calls[0]?.model).toBe(INTEREST_EMBEDDING_MODEL);
    expect(stub.calls[0]?.texts).toEqual(['a の名前: a の説明', 'c の名前: c の説明']);
    expect(rows()).toEqual([
      { topicKey: 'a', embeddedAt: NOW, bytes: 4096 },
      { topicKey: 'b', embeddedAt: 1_000, bytes: 4096 },
      { topicKey: 'c', embeddedAt: NOW, bytes: 4096 },
    ]);
  });

  it('もう一度走らせても、embed しない', async () => {
    const { stub, embed, seedTopic } = setup();
    seedTopic('a', 0);
    await embed.run({ userId: USER_ID });

    expect(await embed.run({ userId: USER_ID })).toMatchObject({ ok: true, val: { embedded: 0 } });

    expect(stub.calls).toHaveLength(1);
  });

  it('topic が 1 件も無ければ、topic を作らず embed もせず、空の一覧を返す', async () => {
    const { stub, embed, rows } = setup();

    const result = await embed.run({ userId: USER_ID });

    expect(result).toMatchObject({ ok: true, val: { embedded: 0, topics: [] } });
    expect(stub.calls).toHaveLength(0);
    expect(rows()).toEqual([]);
  });

  it('textEmbedder が無ければ embed せず、embedding が NULL のままの一覧を返す', async () => {
    const { embed, seedTopic, rows } = setup({ textEmbedder: null });
    seedTopic('a', 0);

    const result = await embed.run({ userId: USER_ID });

    expect(result).toMatchObject({ ok: true, val: { embedded: 0 } });
    expect(result.ok && result.val.topics.map((topic) => topic.embedding)).toEqual([null]);
    expect(rows()).toEqual([{ topicKey: 'a', embeddedAt: null, bytes: null }]);
  });

  it('埋め込みに失敗しても topic は残したまま、embedded を 0 にする', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failing: TextEmbedder = {
      embed: () => RA.err({ type: 'AiError', message: 'boom' }),
    };
    const { embed, seedTopic, rows } = setup({ textEmbedder: failing });
    seedTopic('a', 0);

    expect(await embed.run({ userId: USER_ID })).toMatchObject({ ok: true, val: { embedded: 0 } });

    expect(rows()).toEqual([{ topicKey: 'a', embeddedAt: null, bytes: null }]);
  });

  it('embed の後に取り直した topic の一覧を、embedding 付きで返す', async () => {
    const { embed, seedTopic } = setup();
    seedTopic('a', 0);
    seedTopic('b', 1);

    const result = await embed.run({ userId: USER_ID });

    expect(result.ok && result.val.topics.map((topic) => topic.topicKey)).toEqual(['a', 'b']);
    expect(result.ok && result.val.topics.every((topic) => topic.embedding?.length === 1024)).toBe(true);
  });
});
