import { RA } from '@iwasa-kosui/result';

import { Instant } from '../domain/instant/instant.ts';
import type { RegistrationMode } from '../domain/registration/registrationMode.ts';
import { type RegistrationModeChangedStore, RegistrationPolicy } from '../domain/registration/registrationPolicy.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId; mode: RegistrationMode }>;

export type ChangeRegistrationModeUseCase = UseCase<Input, RegistrationMode, NotInstanceAdminError>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  registrationModeChangedStore: RegistrationModeChangedStore;
}>;

const create = ({ isInstanceAdmin, registrationModeChangedStore }: Deps): ChangeRegistrationModeUseCase => {
  const run = async ({ actorUserId, mode }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    const event = RegistrationPolicy.changeMode(mode, Instant.now());
    return RA.flow(
      registrationModeChangedStore.store(event),
      RA.map(() => event.aggregateState.mode),
    );
  };

  return { run };
};

export const ChangeRegistrationModeUseCase = { create } as const;
