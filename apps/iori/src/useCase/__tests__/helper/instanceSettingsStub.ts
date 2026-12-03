import { RA } from '@iwasa-kosui/result';

import { InstanceSettings } from '../../../domain/instanceSettings/instanceSettings.ts';
import type { GetInstanceSettingsUseCase } from '../../getInstanceSettings.ts';

export const getInstanceSettingsWith = (overrides: Partial<InstanceSettings> = {}): GetInstanceSettingsUseCase => ({
  run: async () =>
    RA.ok(InstanceSettings.orThrow({
      siteName: 'My Site',
      siteDescription: '',
      aboutText: '',
      timeZone: 'UTC',
      locale: 'ja',
      botPersona: '',
      ...overrides,
    })),
});

export const getInstanceSettingsWithTimeZone = (timeZone: string): GetInstanceSettingsUseCase =>
  getInstanceSettingsWith({ timeZone });
