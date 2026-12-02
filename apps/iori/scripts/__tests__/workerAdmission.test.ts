import { describe, expect, it } from 'vitest';

import { parseAdmission } from '../workerAdmission.ts';
import { admissionFixture } from './admissionFixture.ts';

describe('Worker admission', () => {
  it('fails closed for absent, malformed and inconsistent identity', () => {
    for (
      const env of [{}, { IORI_ADMISSION_MODE: 'active' }, { ...admissionFixture(), IORI_ADMISSION_MODE: 'unknown' }, {
        ...admissionFixture(),
        ORIGIN: 'https://other.test',
      }]
    ) {
      expect(parseAdmission(env)).toBeUndefined();
    }
  });
});
