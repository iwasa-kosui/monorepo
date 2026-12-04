import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';

import { createD1Db } from '../src/adaptor/d1/client.ts';
import { createD1PluginInstallationSuspendedStore } from '../src/adaptor/d1/pluginInstallation/pluginInstallationFailureStore.ts';
import { createD1PluginInstallationResumedStore } from '../src/adaptor/d1/pluginInstallation/pluginInstallationResumedStore.ts';
import { Instant } from '../src/domain/instant/instant.ts';
import { PluginId } from '../src/domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PLUGIN_FAILURE_SUSPEND_THRESHOLD,
  PluginInstallation,
} from '../src/domain/pluginInstallation/pluginInstallation.ts';
import { UserId } from '../src/domain/user/userId.ts';

const db = createD1Db(env.DB);
const suspendedStore = createD1PluginInstallationSuspendedStore(db);
const resumedStore = createD1PluginInstallationResumedStore(db);
const pluginId = PluginId.orThrow('alpha');
const admin = UserId.orThrow('00000000-0000-4000-8000-000000000001');

const putInstallation = (state: Readonly<{ consecutiveFailures: number; suspendedUntil: number | null }>) =>
  env.DB.prepare(
    'INSERT INTO plugin_installations(plugin_id, enabled, settings, updated_at, consecutive_failures, suspended_until) VALUES (?, 1, ?, 1000, ?, ?)',
  ).bind(pluginId, '{}', state.consecutiveFailures, state.suspendedUntil).run();

const installationRows = async () =>
  (await env.DB.prepare('SELECT * FROM plugin_installations').all<Record<string, unknown>>()).results;

const allEventRows = async () => (await env.DB.prepare('SELECT * FROM domain_events').all()).results;

const suspendEvent = (lastError: string, at: number) =>
  PluginInstallation.suspend({ pluginId, lastError }, Instant.orThrow(at));

const resumeEventAt = (suspendedEvent: ReturnType<typeof suspendEvent>, at: number) => {
  const current = PluginInstallation.change({ pluginId, enabled: true }, Instant.orThrow(1_000)).aggregateState;
  const resumed = PluginInstallation.resume(
    current,
    PluginInstallation.suspendedHealthOf(suspendedEvent),
    { resumedBy: admin },
    Instant.orThrow(at),
  );
  if (!resumed.ok) throw new Error('resume failed');
  return resumed.val.event;
};

beforeEach(async () => {
  await env.DB.prepare('DELETE FROM plugin_installations').run();
  await env.DB.prepare('DELETE FROM domain_events').run();
});

describe('プラグインの停止の解除の Store on workerd D1', () => {
  it('停止中の行の解除は true を返し、suspended_until を null にし、解除のイベントを1行書く', async () => {
    const suspended = suspendEvent('boom', 10_000);
    await putInstallation({ consecutiveFailures: 0, suspendedUntil: suspended.eventPayload.suspendedUntil });

    const stored = await resumedStore.store(resumeEventAt(suspended, 20_000));

    expect(stored).toEqual({ ok: true, val: true });
    expect(await installationRows()).toMatchObject([{ plugin_id: 'alpha', suspended_until: null, updated_at: 20_000 }]);
    expect(await allEventRows()).toMatchObject([{ eventName: 'pluginInstallation.resumed' }]);
  });

  it('停止していない行の解除は false を返し、plugin_installations も domain_events も変えない', async () => {
    const suspended = suspendEvent('boom', 10_000);
    await putInstallation({ consecutiveFailures: 0, suspendedUntil: null });
    const before = await installationRows();

    const stored = await resumedStore.store(resumeEventAt(suspended, 20_000));

    expect(stored).toEqual({ ok: true, val: false });
    expect(await installationRows()).toEqual(before);
    expect(await allEventRows()).toEqual([]);
  });
});

describe('プラグインの停止の Store on workerd D1', () => {
  it('同じ pluginId の停止のイベントを2件まとめて store すると、domain_events は1行で、plugin_installations は停止の状態になる', async () => {
    await putInstallation({ consecutiveFailures: PLUGIN_FAILURE_SUSPEND_THRESHOLD, suspendedUntil: null });
    const first = suspendEvent('first', 10_000);

    await suspendedStore.store(first, suspendEvent('second', 20_000));

    expect(await allEventRows()).toMatchObject([{ eventName: 'pluginInstallation.suspended' }]);
    expect(await installationRows()).toMatchObject([{
      plugin_id: 'alpha',
      consecutive_failures: 0,
      suspended_until: first.eventPayload.suspendedUntil,
      updated_at: 10_000,
    }]);
  });
});
