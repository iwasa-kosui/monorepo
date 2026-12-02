import { RA } from '@iwasa-kosui/result';
import { eq } from 'drizzle-orm';

import {
  InstanceSettings,
  type InstanceSettingsResolver,
  InstanceTimeZone,
} from '../../../domain/instanceSettings/instanceSettings.ts';
import type { IoriD1Db } from '../client.ts';
import { instanceSettingsTable } from '../schema.ts';

export const createD1InstanceSettingsResolver = (db: IoriD1Db): InstanceSettingsResolver => ({
  resolve: async () => {
    const [row] = await db.select().from(instanceSettingsTable)
      .where(eq(instanceSettingsTable.id, 1))
      .limit(1);
    return RA.ok(
      row === undefined ? undefined : InstanceSettings.parseOrThrow({
        siteName: row.siteName,
        siteDescription: row.siteDescription,
        aboutText: row.aboutText,
        timeZone: InstanceTimeZone.resolveDefault(row.timeZone),
        locale: row.locale,
        botPersona: row.botPersona,
      }),
    );
  },
});
