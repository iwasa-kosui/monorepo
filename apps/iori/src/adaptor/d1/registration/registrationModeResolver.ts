import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import { RegistrationMode } from '../../../domain/registration/registrationMode.ts';
import type { RegistrationModeResolver } from '../../../domain/registration/registrationPolicy.ts';
import type { IoriD1Db } from '../client.ts';
import { registrationPolicyTable } from '../schema.ts';

export const createD1RegistrationModeResolver = (db: IoriD1Db): RegistrationModeResolver => ({
  resolve: async () => {
    const [row] = await db.select({ mode: registrationPolicyTable.mode }).from(registrationPolicyTable)
      .where(eq(registrationPolicyTable.id, 1))
      .limit(1);
    return RA.ok(row === undefined ? RegistrationMode.default : RegistrationMode.parseOrThrow(row.mode));
  },
});
