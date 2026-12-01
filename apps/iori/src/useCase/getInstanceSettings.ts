import { RA } from '@iwasa-kosui/result';

import { InstanceSettings, type InstanceSettingsResolver } from '../domain/instanceSettings/instanceSettings.ts';
import type { UseCase } from './useCase.ts';

export type GetInstanceSettingsUseCase = UseCase<void, InstanceSettings, never>;

type Deps = Readonly<{
  instanceSettingsResolver: InstanceSettingsResolver;
  origin: string;
  defaultTimeZone: string | undefined;
}>;

const create = ({ instanceSettingsResolver, origin, defaultTimeZone }: Deps): GetInstanceSettingsUseCase => {
  const run = async () =>
    RA.flow(
      instanceSettingsResolver.resolve(),
      RA.map((settings) => settings ?? InstanceSettings.createDefault(origin, defaultTimeZone)),
    );

  return { run };
};

export const GetInstanceSettingsUseCase = { create } as const;
