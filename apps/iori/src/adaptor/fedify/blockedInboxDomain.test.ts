import type { Federation } from '@fedify/fedify';
import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { federationWithObjectNotFound } from './activityPubObjectNotFound.ts';
import { findBlockedInboxDomain, isBlockedHost } from './blockedInboxDomain.ts';

const BLOCKED_DOMAINS = ['blocked.example'];

const relayedCreate = (author: string) => ({
  '@context': 'https://www.w3.org/ns/activitystreams',
  id: `${author}/statuses/1/activity`,
  type: 'Create',
  actor: author,
  object: { id: `${author}/statuses/1`, type: 'Note', attributedTo: author },
  signature: { type: 'RsaSignature2017', creator: `${author}#main-key` },
});

const relayedAnnounce = (author: string) => ({
  '@context': 'https://www.w3.org/ns/activitystreams',
  id: 'https://relay.example/activities/1',
  type: 'Announce',
  actor: 'https://relay.example/actor',
  object: `${author}/statuses/1`,
});

describe('isBlockedHost', () => {
  it('blocks the domain itself and its subdomains, ignoring case', () => {
    expect(isBlockedHost('blocked.example', 'blocked.example')).toBe(true);
    expect(isBlockedHost('media.blocked.example', 'blocked.example')).toBe(true);
    expect(isBlockedHost('Blocked.Example', 'blocked.example')).toBe(true);
  });

  it('blocks an id whose hostname ends with a trailing dot', () => {
    expect(findBlockedInboxDomain({ type: 'Create', actor: 'https://blocked.example./users/a' }, BLOCKED_DOMAINS)).toBe(
      'blocked.example',
    );
  });

  it('does not block a different domain that only shares the tail', () => {
    expect(isBlockedHost('notblocked.example', 'blocked.example')).toBe(false);
    expect(isBlockedHost('blocked.example.example', 'blocked.example')).toBe(false);
    expect(isBlockedHost('online', 'blocked.example')).toBe(false);
  });
});

describe('findBlockedInboxDomain', () => {
  it('finds the domain in actor, object, object.attributedTo, or signature.creator', () => {
    const author = 'https://blocked.example/users/a';
    expect(findBlockedInboxDomain({ type: 'Create', actor: author }, BLOCKED_DOMAINS)).toBe('blocked.example');
    expect(findBlockedInboxDomain(relayedAnnounce(author), BLOCKED_DOMAINS)).toBe('blocked.example');
    expect(
      findBlockedInboxDomain({
        type: 'Create',
        actor: 'https://relay.example/actor',
        object: { id: 'https://relay.example/o', attributedTo: author },
      }, BLOCKED_DOMAINS),
    ).toBe('blocked.example');
    expect(
      findBlockedInboxDomain({
        type: 'Create',
        actor: 'https://relay.example/actor',
        signature: { creator: `${author}#main-key` },
      }, BLOCKED_DOMAINS),
    ).toBe('blocked.example');
  });

  it('returns undefined for other domains and for values that are not activities', () => {
    expect(findBlockedInboxDomain(relayedCreate('https://notblocked.example/users/a'), BLOCKED_DOMAINS))
      .toBeUndefined();
    expect(findBlockedInboxDomain(relayedCreate('https://mastodon.example/users/a'), BLOCKED_DOMAINS)).toBeUndefined();
    expect(findBlockedInboxDomain(undefined, BLOCKED_DOMAINS)).toBeUndefined();
    expect(findBlockedInboxDomain('not an object', BLOCKED_DOMAINS)).toBeUndefined();
    expect(findBlockedInboxDomain({ actor: 'not a url' }, BLOCKED_DOMAINS)).toBeUndefined();
  });
});

describe('federationWithObjectNotFound with blocked inbox domains', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const setup = () => {
    const fetch = vi.fn(async () => new Response('federated', { status: 202 }));
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const app = new Hono();
    app.use(
      '*',
      federationWithObjectNotFound({ fetch } as unknown as Federation<void>, () => undefined, BLOCKED_DOMAINS),
    );
    app.all('*', (c) => c.text('next'));
    const post = (path: string, body: string) =>
      app.request(`https://iori.example${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/activity+json' },
        body,
      });
    return { fetch, info, post };
  };

  it.each([
    [
      'a relayed Create to the shared inbox',
      '/inbox',
      relayedCreate('https://blocked.example/users/a'),
      'blocked.example',
    ],
    [
      'a relayed Announce to the shared inbox',
      '/inbox',
      relayedAnnounce('https://blocked.example/users/a'),
      'blocked.example',
    ],
    [
      'a Create to a personal inbox',
      '/users/kosui/inbox',
      relayedCreate('https://blocked.example/users/a'),
      'blocked.example',
    ],
  ])('answers 202 without passing %s to Fedify', async (_label, path, activity, domain) => {
    const { fetch, info, post } = setup();

    const response = await post(path, JSON.stringify(activity));

    expect(response.status).toBe(202);
    expect(fetch).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith('iori inbox: dropped an activity from a blocked domain.', {
      domain,
      activityType: activity.type,
      path,
    });
  });

  it('passes an activity from a domain that only shares the tail to Fedify', async () => {
    const { fetch, info, post } = setup();

    await post('/inbox', JSON.stringify(relayedCreate('https://notblocked.example/users/a')));

    expect(fetch).toHaveBeenCalledOnce();
    expect(info).not.toHaveBeenCalled();
  });

  it('passes every activity to Fedify when no domain is blocked', async () => {
    const fetch = vi.fn(async () => new Response('federated', { status: 202 }));
    const app = new Hono();
    app.use('*', federationWithObjectNotFound({ fetch } as unknown as Federation<void>, () => undefined, []));

    await app.request('https://iori.example/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/activity+json' },
      body: JSON.stringify(relayedCreate('https://blocked.example/users/a')),
    });

    expect(fetch).toHaveBeenCalledOnce();
  });

  it('passes a body that is not JSON to Fedify with the body unread', async () => {
    const { fetch, post } = setup();

    await post('/inbox', 'not json');

    expect(fetch).toHaveBeenCalledOnce();
    const [request] = fetch.mock.calls[0] as unknown as [Request];
    expect(await request.text()).toBe('not json');
  });

  it('passes the body of an activity from an allowed domain to Fedify unread', async () => {
    const { fetch, post } = setup();
    const body = JSON.stringify(relayedCreate('https://mastodon.example/users/a'));

    await post('/inbox', body);

    const [request] = fetch.mock.calls[0] as unknown as [Request];
    expect(await request.text()).toBe(body);
  });
});
