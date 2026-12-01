import { afterEach, describe, expect, it } from 'vitest';

import { Instant } from '../../../domain/instant/instant.ts';
import { RegistrationPolicy } from '../../../domain/registration/registrationPolicy.ts';
import { createD1RegistrationModeChangedStore } from '../registration/registrationModeChangedStore.ts';
import { createD1RegistrationModeResolver } from '../registration/registrationModeResolver.ts';
import { createSqliteD1Fixture } from './sqliteFixture.ts';

const fixtures: Array<ReturnType<typeof createSqliteD1Fixture>> = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.sqlite.close();
});

const setup = () => {
  const fixture = createSqliteD1Fixture();
  fixtures.push(fixture);
  return {
    fixture,
    resolver: createD1RegistrationModeResolver(fixture.db),
    store: createD1RegistrationModeChangedStore(fixture.db),
  };
};

describe('registration_policy', () => {
  it('行がなければ、リゾルバーは invite を返す', async () => {
    const { resolver } = setup();

    expect(await resolver.resolve()).toMatchObject({ ok: true, val: 'invite' });
  });

  it('migration は registration_policy に行を入れない', () => {
    const { fixture } = setup();

    expect(fixture.sqlite.prepare('SELECT * FROM registration_policy').all()).toEqual([]);
  });

  it('id が 1 以外の行は追加できない', () => {
    const { fixture } = setup();

    expect(() =>
      fixture.sqlite.prepare('INSERT INTO registration_policy(id,mode,updatedAt) VALUES (2,?,?)').run('open', 1_000)
    ).toThrow('registration_policy_single_row');
  });

  it('ストアは方式を 1 行に保存し、同じ batch で domain_events に記録する', async () => {
    const { fixture, resolver, store } = setup();

    const result = await store.store(RegistrationPolicy.changeMode('open', Instant.orThrow(1_000)));

    expect(result.ok).toBe(true);
    expect(await resolver.resolve()).toMatchObject({ ok: true, val: 'open' });
    expect(fixture.sqlite.prepare('SELECT id, mode, updatedAt FROM registration_policy').all()).toEqual([
      { id: 1, mode: 'open', updatedAt: 1_000 },
    ]);
    expect(
      fixture.sqlite.prepare('SELECT aggregateName, eventName, aggregateState FROM domain_events').all(),
    ).toEqual([
      {
        aggregateName: 'registrationPolicy',
        eventName: 'registrationPolicy.modeChanged',
        aggregateState: JSON.stringify({ mode: 'open', updatedAt: 1_000 }),
      },
    ]);
  });

  it('2 回目の変更は同じ行を更新し、イベントは追記する', async () => {
    const { fixture, resolver, store } = setup();
    await store.store(RegistrationPolicy.changeMode('open', Instant.orThrow(1_000)));

    await store.store(RegistrationPolicy.changeMode('admin_created', Instant.orThrow(2_000)));

    expect(await resolver.resolve()).toMatchObject({ ok: true, val: 'admin_created' });
    expect(fixture.sqlite.prepare('SELECT id, mode, updatedAt FROM registration_policy').all()).toEqual([
      { id: 1, mode: 'admin_created', updatedAt: 2_000 },
    ]);
    expect(fixture.sqlite.prepare('SELECT COUNT(*) AS n FROM domain_events').get()).toEqual({ n: 2 });
  });
});
