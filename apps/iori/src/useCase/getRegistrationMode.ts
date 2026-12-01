import { RA } from '@iwasa-kosui/result';

import type { RegistrationMode } from '../domain/registration/registrationMode.ts';
import type { RegistrationModeResolver } from '../domain/registration/registrationPolicy.ts';
import { NotInstanceAdminError } from '../domain/user/user.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ actorUserId: UserId }>;

export type GetRegistrationModeUseCase = UseCase<Input, RegistrationMode, NotInstanceAdminError>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  registrationModeResolver: RegistrationModeResolver;
}>;

const create = ({ isInstanceAdmin, registrationModeResolver }: Deps): GetRegistrationModeUseCase => {
  const run = async ({ actorUserId }: Input) => {
    if (!await isInstanceAdmin(actorUserId)) {
      return RA.err(NotInstanceAdminError.create(actorUserId));
    }
    return registrationModeResolver.resolve();
  };

  return { run };
};

export const GetRegistrationModeUseCase = { create } as const;
