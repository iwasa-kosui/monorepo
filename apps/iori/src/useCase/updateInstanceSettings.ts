import { RA, type ResultAsync } from '@iwasa-kosui/result';

import { InstanceSettings, type InstanceSettingsSavedStore } from '../domain/instanceSettings/instanceSettings.ts';
import { Instant } from '../domain/instant/instant.ts';
import type { UserId } from '../domain/user/userId.ts';
import type { IsInstanceAdmin } from './isInstanceAdmin.ts';
import type { UseCase } from './useCase.ts';

type Input = Readonly<{ userId: UserId | undefined; settings: InstanceSettings }>;

export type InstanceSettingsForbiddenError = Readonly<{ type: 'InstanceSettingsForbiddenError' }>;

export type UpdateInstanceSettingsUseCase = UseCase<Input, InstanceSettings, InstanceSettingsForbiddenError>;

type Deps = Readonly<{
  isInstanceAdmin: IsInstanceAdmin;
  instanceSettingsSavedStore: InstanceSettingsSavedStore;
}>;

const create = ({ isInstanceAdmin, instanceSettingsSavedStore }: Deps): UpdateInstanceSettingsUseCase => {
  const run = async (
    { userId, settings }: Input,
  ): Promise<Awaited<ResultAsync<InstanceSettings, InstanceSettingsForbiddenError>>> => {
    if (!await isInstanceAdmin(userId)) {
      return RA.err({ type: 'InstanceSettingsForbiddenError' } as const);
    }
    return RA.flow(
      RA.ok(InstanceSettings.save(settings, Instant.now())),
      RA.andThrough((event) => instanceSettingsSavedStore.store(event)),
      RA.map((event) => event.aggregateState),
    );
  };

  return { run };
};

export const UpdateInstanceSettingsUseCase = { create } as const;
