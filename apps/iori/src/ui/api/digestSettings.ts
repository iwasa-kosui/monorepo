import { InstanceLocale } from '../../domain/instanceSettings/instanceSettings.ts';
import { createTranslator, type Translator } from '../../i18n/translator.ts';

export type DigestSubscriptionBody = Readonly<{
  enabled: boolean;
  deliveryHour: number;
  timeZone: string | null;
}>;

export type DigestTopicBody = Readonly<{
  topicKey: string;
  name: string;
  description: string;
  enabled: boolean;
}>;

export type NewDigestTopic = Readonly<{
  name: string;
  description: string;
}>;

export type DigestOutcome<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; message: string }>;

const subscriptionPath = '/api/iori/v1/digest/subscription';
const topicsPath = '/api/iori/v1/digest-topics';

export const DELIVERY_HOURS: readonly number[] = Array.from({ length: 24 }, (_, hour) => hour);

const CRON_MINUTE_IN_UTC = 30;

export const deliveryMinute = (timeZone: string, at: Date = new Date()): number => {
  const cronTick = new Date(at);
  cronTick.setUTCMinutes(CRON_MINUTE_IN_UTC, 0, 0);
  const minute = new Intl.DateTimeFormat('en-US', { timeZone, minute: 'numeric' })
    .formatToParts(cronTick)
    .find((part) => part.type === 'minute');
  if (minute === undefined) throw new Error(`could not resolve the minute in ${timeZone}`);
  return Number(minute.value);
};

export const formatDeliveryHour = (hour: number, minute: number): string =>
  `${hour}:${String(minute).padStart(2, '0')}`;

export const timeZoneOptions = (supported: readonly string[], current: string | null): readonly string[] => {
  if (current === null || supported.includes(current)) return supported;
  return [current, ...supported];
};

const pickSubscription = (json: unknown): DigestSubscriptionBody =>
  (json as { subscription: DigestSubscriptionBody }).subscription;

export const fetchDigestSubscriptionOrThrow = async (): Promise<DigestSubscriptionBody> => {
  const response = await fetch(subscriptionPath);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return pickSubscription(await response.json());
};

export const fetchDigestTopicsOrThrow = async (): Promise<readonly DigestTopicBody[]> => {
  const response = await fetch(topicsPath);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json() as { topics: readonly DigestTopicBody[] };
  return data.topics;
};

const send = async <T>(
  path: string,
  method: 'PUT' | 'POST' | 'PATCH',
  body: unknown,
  failureMessage: (status: number) => string,
  pick: (json: unknown) => T,
  t: Translator,
): Promise<DigestOutcome<T>> => {
  try {
    const response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) return { ok: false, message: failureMessage(response.status) };
    return { ok: true, value: pick(await response.json()) };
  } catch {
    return { ok: false, message: t('digestSettings.networkFailed') };
  }
};

const subscriptionFailureMessage = (status: number, t: Translator): string => {
  if (status === 400) return t('digestSettings.invalidSubscription');
  if (status === 401 || status === 403) return t('digestSettings.forbidden');
  return t('digestSettings.saveFailed');
};

const addTopicFailureMessage = (status: number, t: Translator): string => {
  if (status === 400) return t('digestSettings.invalidTopic');
  if (status === 401 || status === 403) return t('digestSettings.forbidden');
  return t('digestSettings.addTopicFailed');
};

const changeTopicFailureMessage = (status: number, t: Translator): string => {
  if (status === 404) return t('digestSettings.topicNotFound');
  if (status === 401 || status === 403) return t('digestSettings.forbidden');
  return t('digestSettings.changeTopicFailed');
};

const pickTopic = (json: unknown): DigestTopicBody => (json as { topic: DigestTopicBody }).topic;

const defaultTranslator = (): Translator => createTranslator(InstanceLocale.fallback);

export const saveDigestSubscription = (
  subscription: DigestSubscriptionBody,
  t: Translator = defaultTranslator(),
): Promise<DigestOutcome<DigestSubscriptionBody>> =>
  send(subscriptionPath, 'PUT', subscription, (status) => subscriptionFailureMessage(status, t), pickSubscription, t);

export const addDigestTopic = (
  topic: NewDigestTopic,
  t: Translator = defaultTranslator(),
): Promise<DigestOutcome<DigestTopicBody>> =>
  send(topicsPath, 'POST', topic, (status) => addTopicFailureMessage(status, t), pickTopic, t);

export const changeDigestTopicEnabled = (
  topicKey: string,
  enabled: boolean,
  t: Translator = defaultTranslator(),
): Promise<DigestOutcome<DigestTopicBody>> =>
  send(
    `${topicsPath}/${encodeURIComponent(topicKey)}`,
    'PATCH',
    { enabled },
    (status) => changeTopicFailureMessage(status, t),
    pickTopic,
    t,
  );
