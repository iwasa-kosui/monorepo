import type {
  IoriPlugin,
  PluginLogger,
  PluginSecrets,
  PluginSettings as PluginSettingsOf,
} from '@iwasa-kosui/iori-plugin-api';

import type { ActorResolverById } from '../adaptor/d1/actor/actorResolverById.ts';
import type { ActorId } from '../domain/actor/actorId.ts';
import { Instant } from '../domain/instant/instant.ts';
import {
  PluginActorSetting,
  type PluginActorSettingResolver,
  type PluginActorSettingValuesResolver,
  PluginId,
  type PluginSettingsValues,
} from '../domain/pluginActorSetting/pluginActorSetting.ts';
import {
  PLUGIN_FAILURE_SUSPEND_THRESHOLD,
  type PluginFailureCounter,
  PluginInstallation,
  type PluginInstallationHealth,
  type PluginInstallationHealthResolver,
  type PluginInstallationResolver,
  type PluginInstallationSettingsValuesResolver,
  type PluginInstallationSuspendedStore,
} from '../domain/pluginInstallation/pluginInstallation.ts';
import type { UserResolver } from '../domain/user/user.ts';
import type { PluginSecretsFor } from './pluginSealedValues.ts';
import { PluginSettings } from './pluginSettings.ts';

export type PluginInvocationPorts = Readonly<{
  installationResolver: PluginInstallationResolver;
  healthResolver: PluginInstallationHealthResolver;
  actorSettingResolver: PluginActorSettingResolver;
  installationSettingsValuesResolver: PluginInstallationSettingsValuesResolver;
  actorSettingValuesResolver: PluginActorSettingValuesResolver;
  actorResolverById: ActorResolverById;
  userResolver: UserResolver;
  failureCounter: PluginFailureCounter;
  suspendedStore: PluginInstallationSuspendedStore;
  secretsFor: PluginSecretsFor;
}>;

export type PluginInvocationActor = Readonly<{ id: string; username: string }>;

export type PreparedPluginInvocation = Readonly<{
  pluginId: PluginId;
  health: PluginInstallationHealth | undefined;
  actor: PluginInvocationActor | undefined;
  settings: PluginSettingsOf;
  secrets: PluginSecrets;
  log: PluginLogger;
}>;

export const summarizeError = (error: unknown): string => error instanceof Error ? error.message : String(error);

export class PluginTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`timed out after ${timeoutMs} ms`);
  }
}

export const runWithTimeout = async (run: () => void | Promise<void>, timeoutMs: number): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new PluginTimeoutError(timeoutMs)), timeoutMs);
  });
  try {
    await Promise.race([(async () => run())(), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

const resolveActor = async (
  ports: PluginInvocationPorts,
  pluginId: PluginId,
  actorId: ActorId,
): Promise<PluginInvocationActor | undefined> => {
  const setting = (await ports.actorSettingResolver.resolve({ pluginId, actorId })).val;
  if (!PluginActorSetting.isEnabled(setting)) return undefined;
  const actor = (await ports.actorResolverById.resolve(actorId)).val;
  if (actor === undefined || actor.type !== 'local') return undefined;
  const user = (await ports.userResolver.resolve(actor.userId)).val;
  return user === undefined ? undefined : { id: actor.id, username: user.username };
};

export const recordFailure = async (
  ports: PluginInvocationPorts,
  pluginId: PluginId,
  error: unknown,
  now: () => number,
): Promise<void> => {
  const failures = (await ports.failureCounter.recordFailure(pluginId, Instant.orThrow(now()))).val;
  if (failures < PLUGIN_FAILURE_SUSPEND_THRESHOLD) return;
  const suspended = PluginInstallation.suspend({ pluginId, lastError: summarizeError(error) }, Instant.orThrow(now()));
  await ports.suspendedStore.store(suspended);
  console.error('iori plugin suspended after consecutive failures.', {
    pluginId,
    suspendedUntil: suspended.eventPayload.suspendedUntil,
  });
};

export const preparePluginInvocation = async (
  ports: PluginInvocationPorts,
  deps: Readonly<{ now: () => number; createLogger: (pluginId: string) => PluginLogger }>,
  input: Readonly<{
    plugin: IoriPlugin;
    actorId: ActorId | undefined;
    settingsWarning: string;
    warningFields: Readonly<Record<string, unknown>>;
  }>,
): Promise<PreparedPluginInvocation | undefined> => {
  const { plugin, actorId } = input;
  const pluginId = PluginId.orThrow(plugin.id);
  if (!PluginInstallation.isEnabled((await ports.installationResolver.resolve(pluginId)).val)) return undefined;
  const health: PluginInstallationHealth | undefined = (await ports.healthResolver.resolve(pluginId)).val;
  if (PluginInstallation.isSuspended(health, Instant.orThrow(deps.now()))) return undefined;
  const instanceSettings = PluginSettings.parse(
    plugin,
    'instance',
    (await ports.installationSettingsValuesResolver.resolve(pluginId)).val,
  );
  if (!instanceSettings.ok) {
    console.warn(input.settingsWarning, { ...input.warningFields, kind: 'instance' });
    return undefined;
  }
  const actor = actorId === undefined ? undefined : await resolveActor(ports, pluginId, actorId);
  if (actorId !== undefined && actor === undefined) return undefined;
  let actorSettings: PluginSettingsValues | undefined;
  if (actor !== undefined && actorId !== undefined) {
    const parsed = PluginSettings.parse(
      plugin,
      'actor',
      (await ports.actorSettingValuesResolver.resolve({ pluginId, actorId })).val,
    );
    if (!parsed.ok) {
      console.warn(input.settingsWarning, { ...input.warningFields, kind: 'actor' });
      return undefined;
    }
    actorSettings = parsed.values;
  }
  return {
    pluginId,
    health,
    actor,
    settings: { instance: instanceSettings.values, ...(actorSettings === undefined ? {} : { actor: actorSettings }) },
    secrets: ports.secretsFor(plugin, actorId),
    log: deps.createLogger(plugin.id),
  };
};

export const runPluginInvocation = async (
  ports: PluginInvocationPorts,
  prepared: PreparedPluginInvocation,
  run: () => void | Promise<void>,
  deps: Readonly<{ now: () => number; timeoutMs: number }>,
  failure: Readonly<{ message: string; fields: Readonly<Record<string, unknown>> }>,
): Promise<boolean> => {
  try {
    await runWithTimeout(run, deps.timeoutMs);
  } catch (error) {
    console.error(failure.message, { ...failure.fields, error: summarizeError(error) });
    await recordFailure(ports, prepared.pluginId, error, deps.now);
    return false;
  }
  if ((prepared.health?.consecutiveFailures ?? 0) > 0) await ports.failureCounter.recordSuccess(prepared.pluginId);
  return true;
};
