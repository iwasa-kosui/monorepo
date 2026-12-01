import { BLUESKY_LOGIN_RETRY_COOLDOWN_MS } from '../adaptor/bluesky/blueskyClient.ts';
import { createD1BlueskyStoredCredentialResolver } from '../adaptor/d1/blueskyCredential/blueskyCredentialStore.ts';
import {
  createD1BlueskyLoginFailureDeletedStore,
  createD1BlueskyLoginFailureResolver,
  createD1BlueskyLoginFailureSavedStore,
} from '../adaptor/d1/blueskyCrosspost/blueskyLoginFailureStore.ts';
import { createD1Db } from '../adaptor/d1/client.ts';
import { createD1AdminUsersResolver } from '../adaptor/d1/user/adminUsersResolver.ts';
import { Instant } from '../domain/instant/instant.ts';
import { createEnvBlueskyCredentialImporter, resolveBlueskyRuntimeConfig } from '../runtime/blueskyCredential.ts';
import type { ScheduledTask } from './scheduledTasks.ts';

const IMPORT_LOGIN_FAILURE_SCOPE = 'env-credential-import';
const IMPORT_COMPLETED_SCOPE = 'env-credential-imported';

export const createImportBlueskyCredentialFromEnvTask = (
  deps: Readonly<{ fetch?: typeof fetch }> = {},
): ScheduledTask => ({
  name: 'importBlueskyCredentialFromEnv',
  run: async ({ env }) => {
    const identifier = env.BLUESKY_IDENTIFIER?.trim() ?? '';
    const appPassword = env.BLUESKY_APP_PASSWORD?.trim() ?? '';
    if (identifier === '' || appPassword === '') return;
    const config = resolveBlueskyRuntimeConfig(env);
    if (config === undefined) return;
    const db = createD1Db(env.DB);
    const admins = await createD1AdminUsersResolver(db).resolve();
    const admin = admins.ok ? admins.val[0] : undefined;
    if (admin === undefined) return;
    const userId = admin.id;
    const completedAt = await createD1BlueskyLoginFailureResolver(db, userId, IMPORT_COMPLETED_SCOPE).resolve();
    if (!completedAt.ok || completedAt.val !== undefined) return;
    const stored = await createD1BlueskyStoredCredentialResolver(db, userId).resolve();
    if (!stored.ok || stored.val !== undefined) return;
    const failedAt = await createD1BlueskyLoginFailureResolver(db, userId, IMPORT_LOGIN_FAILURE_SCOPE).resolve();
    if (failedAt.ok && failedAt.val !== undefined && Instant.now() - failedAt.val < BLUESKY_LOGIN_RETRY_COOLDOWN_MS) {
      return;
    }
    await createD1BlueskyLoginFailureSavedStore(db, userId, IMPORT_LOGIN_FAILURE_SCOPE).save(Instant.now());
    const imported = await createEnvBlueskyCredentialImporter({ userId, credentialKey: config.credentialKey }, db, deps)
      .run({ userId, identifier, appPassword, currentPassword: '' });
    if (imported.ok) {
      await createD1BlueskyLoginFailureDeletedStore(db, userId, IMPORT_LOGIN_FAILURE_SCOPE).delete();
      await createD1BlueskyLoginFailureSavedStore(db, userId, IMPORT_COMPLETED_SCOPE).save(Instant.now());
      console.info(JSON.stringify({ event: 'bluesky_credential_imported_from_env', userId }));
      return;
    }
    console.warn(
      JSON.stringify({
        event: 'bluesky_credential_import_skipped',
        userId,
        reason: imported.err.type,
        action: 'Correct or delete the BLUESKY_IDENTIFIER and BLUESKY_APP_PASSWORD secrets.',
      }),
    );
  },
});

export const importBlueskyCredentialFromEnvTask = createImportBlueskyCredentialFromEnvTask();
