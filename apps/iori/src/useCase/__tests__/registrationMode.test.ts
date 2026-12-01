import { RA } from '@iwasa-kosui/result';
import { describe, expect, it } from 'vitest';

import type { RegistrationModeChanged } from '../../domain/registration/registrationPolicy.ts';
import type { UserId } from '../../domain/user/userId.ts';
import { ChangeRegistrationModeUseCase } from '../changeRegistrationMode.ts';
import { GetRegistrationModeUseCase } from '../getRegistrationMode.ts';
import { createMockRegistrationModeResolver } from './helper/mockAdaptors.ts';

const adminUserId = crypto.randomUUID() as UserId;
const memberUserId = crypto.randomUUID() as UserId;
const isInstanceAdmin = async (userId: UserId | undefined) => userId === adminUserId;

describe('GetRegistrationModeUseCase', () => {
  it('管理者が実行すると、現在の登録方式を返す', async () => {
    const useCase = GetRegistrationModeUseCase.create({
      isInstanceAdmin,
      registrationModeResolver: createMockRegistrationModeResolver('open'),
    });

    const result = await useCase.run({ actorUserId: adminUserId });

    expect(result).toMatchObject({ ok: true, val: 'open' });
  });

  it('管理者でないユーザーが実行すると、NotInstanceAdminError を返す', async () => {
    const registrationModeResolver = createMockRegistrationModeResolver('open');
    const useCase = GetRegistrationModeUseCase.create({ isInstanceAdmin, registrationModeResolver });

    const result = await useCase.run({ actorUserId: memberUserId });

    expect(result).toMatchObject({ ok: false, err: { type: 'NotInstanceAdminError' } });
    expect(registrationModeResolver.resolve).not.toHaveBeenCalled();
  });
});

describe('ChangeRegistrationModeUseCase', () => {
  const createStore = () => {
    const events: RegistrationModeChanged[] = [];
    return {
      events,
      store: async (...stored: readonly RegistrationModeChanged[]) => {
        events.push(...stored);
        return RA.ok(undefined);
      },
    };
  };

  it('管理者が実行すると、登録方式を変更するイベントを保存して新しい方式を返す', async () => {
    const registrationModeChangedStore = createStore();
    const useCase = ChangeRegistrationModeUseCase.create({ isInstanceAdmin, registrationModeChangedStore });

    const result = await useCase.run({ actorUserId: adminUserId, mode: 'open' });

    expect(result).toMatchObject({ ok: true, val: 'open' });
    expect(registrationModeChangedStore.events).toHaveLength(1);
    expect(registrationModeChangedStore.events[0]).toMatchObject({
      aggregateName: 'registrationPolicy',
      eventName: 'registrationPolicy.modeChanged',
      aggregateState: { mode: 'open' },
    });
  });

  it('管理者でないユーザーが実行すると、NotInstanceAdminError を返して保存しない', async () => {
    const registrationModeChangedStore = createStore();
    const useCase = ChangeRegistrationModeUseCase.create({ isInstanceAdmin, registrationModeChangedStore });

    const result = await useCase.run({ actorUserId: memberUserId, mode: 'open' });

    expect(result).toMatchObject({ ok: false, err: { type: 'NotInstanceAdminError' } });
    expect(registrationModeChangedStore.events).toEqual([]);
  });
});
