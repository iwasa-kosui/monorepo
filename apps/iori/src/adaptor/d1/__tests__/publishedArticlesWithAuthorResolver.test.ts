import { describe, expect, it } from 'vitest';

import { Username } from '../../../domain/user/username.ts';
import { createD1PublishedArticlesWithAuthorResolver } from '../article/publishedArticlesWithAuthorResolver.ts';
import { createMastodonSeed } from './mastodonSeed.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const setup = () => {
  const fixture = createSqliteD1Fixture();
  const seed = createMastodonSeed(fixture);
  const alice = seed.addLocalActor('alice');
  const bob = seed.addLocalActor('bob');
  let sequence = 0;
  const insert = (
    author: { actorId: string; userId: string },
    title: string,
    status: string,
    publishedAt: number | null,
  ) => {
    sequence += 1;
    fixture.sqlite.prepare(
      'INSERT INTO articles(articleId,authorActorId,authorUserId,rootPostId,title,status,createdAt,publishedAt,unpublishedAt) VALUES (?,?,?,?,?,?,?,?,?)',
    ).run(crypto.randomUUID(), author.actorId, author.userId, null, title, status, sequence, publishedAt, null);
  };
  insert(alice, 'alice old', 'published', 1_000);
  insert(bob, 'bob middle', 'published', 2_000);
  insert(alice, 'alice new', 'published', 3_000);
  insert(alice, 'alice draft', 'draft', null);
  insert(bob, 'bob unpublished', 'unpublished', 2_500);
  const resolver = createD1PublishedArticlesWithAuthorResolver(fixture.db);
  const titlesAndAuthors = async (authorUsername?: Username) => {
    const result = await resolver.resolve({ authorUsername });
    if (!result.ok) throw new Error('unreachable');
    return result.val.articles.map(({ article, authorUsername }) => [article.title, authorUsername]);
  };
  return { titlesAndAuthors };
};

describe('createD1PublishedArticlesWithAuthorResolver', () => {
  it('公開済みの記事だけを、公開日時の新しい順に、記事ごとの著者名を付けて返す', async () => {
    const { titlesAndAuthors } = setup();

    expect(await titlesAndAuthors()).toEqual([
      ['alice new', 'alice'],
      ['bob middle', 'bob'],
      ['alice old', 'alice'],
    ]);
  });

  it('authorUsername を指定すると、その著者の公開済みの記事だけを返す', async () => {
    const { titlesAndAuthors } = setup();

    expect(await titlesAndAuthors(Username.orThrow('bob'))).toEqual([['bob middle', 'bob']]);
    expect(await titlesAndAuthors(Username.orThrow('nobody'))).toEqual([]);
  });
});
