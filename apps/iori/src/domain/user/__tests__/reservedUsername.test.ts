import { describe, expect, it } from 'vitest';

import { ReservedUsername } from '../reservedUsername.ts';

describe('ReservedUsername', () => {
  it.each(['agent', 'Agent', 'AGENT', 'iori_bot', 'IORI_BOT', 'iori', 'Iori', 'ior', 'IOR'])(
    'bot のユーザー名と退役した bot のユーザー名 %s は、予約名として扱う',
    (username) => {
      expect(ReservedUsername.isReserved(username)).toBe(true);
    },
  );

  it.each(['alice', 'agent007', 'my-agent', 'iori_', 'io', 'ior2', 'agent ', ''])(
    '予約名と完全に一致しない %j は、予約名として扱わない',
    (username) => {
      expect(ReservedUsername.isReserved(username)).toBe(false);
    },
  );
});
