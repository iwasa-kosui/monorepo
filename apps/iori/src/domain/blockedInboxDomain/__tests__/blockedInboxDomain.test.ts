import { describe, expect, it } from 'vitest';

import { Instant } from '../../instant/instant.ts';
import { UserId } from '../../user/userId.ts';
import { BlockedInboxDomain } from '../blockedInboxDomain.ts';
import { BlockedInboxDomainName } from '../blockedInboxDomainName.ts';

describe('BlockedInboxDomainName', () => {
  it.each([
    ['blocked.example', 'blocked.example'],
    ['  Blocked.Example  ', 'blocked.example'],
    ['blocked.example.', 'blocked.example'],
    ['https://blocked.example', 'blocked.example'],
    ['HTTPS://Blocked.Example/users/alice?x=1#top', 'blocked.example'],
    ['https://blocked.example./', 'blocked.example'],
    ['media.blocked.example', 'media.blocked.example'],
    ['bücher.example', 'xn--bcher-kva.example'],
  ])('%j を %j に正規化する', (input, expected) => {
    expect(BlockedInboxDomainName.parse(input)).toMatchObject({ ok: true, val: expected });
  });

  it.each([
    '',
    '   ',
    'https://',
    'localhost',
    'online',
    '127.0.0.1',
    '192.168.1',
    '[::1]',
    'blocked.example:8080',
    'user@blocked.example',
    'blocked example',
    'blocked..example',
    '.blocked.example',
    '-blocked.example',
    'blocked-.example',
    'blocked_name.example',
    `${'a'.repeat(64)}.example`,
    `${'a.'.repeat(130)}example`,
    '*.blocked.example',
  ])('%j を不正な値として拒否する', (input) => {
    expect(BlockedInboxDomainName.parse(input)).toMatchObject({ ok: false });
  });

  it('正規化した値をもう一度正規化しても変わらない', () => {
    const once = BlockedInboxDomainName.orThrow('https://Bücher.Example./path');

    expect(BlockedInboxDomainName.orThrow(once)).toBe(once);
  });
});

describe('BlockedInboxDomain', () => {
  const domain = BlockedInboxDomainName.orThrow('blocked.example');
  const createdBy = UserId.generate();
  const now = Instant.orThrow(1_000);

  it('add は、追加者と追加時刻を持つ状態を、ドメイン名を集約 ID にしたイベントで返す', () => {
    const event = BlockedInboxDomain.add({ domain, createdBy }, now);

    expect(event).toMatchObject({
      aggregateId: domain,
      aggregateName: 'blockedInboxDomain',
      eventName: 'blockedInboxDomain.added',
      aggregateState: { domain, createdBy, createdAt: now },
      occurredAt: now,
    });
  });

  it('remove は、状態を持たず、ドメイン名だけをペイロードに持つイベントを返す', () => {
    const blocked = BlockedInboxDomain.add({ domain, createdBy }, now).aggregateState;

    const event = BlockedInboxDomain.remove(blocked, Instant.orThrow(2_000));

    expect(event).toMatchObject({
      aggregateId: domain,
      eventName: 'blockedInboxDomain.removed',
      aggregateState: undefined,
      eventPayload: { domain },
      occurredAt: 2_000,
    });
  });
});
