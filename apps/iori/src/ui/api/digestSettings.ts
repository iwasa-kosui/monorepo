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

export const formatDeliveryHour = (hour: number): string => `${hour}:30`;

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

const networkFailureMessage = '通信に失敗しました。もう一度お試しください';

const send = async <T>(
  path: string,
  method: 'PUT' | 'POST' | 'PATCH',
  body: unknown,
  failureMessage: (status: number) => string,
  pick: (json: unknown) => T,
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
    return { ok: false, message: networkFailureMessage };
  }
};

const forbiddenMessage = 'この操作を行う権限がありません。ページを読み込み直してください';

const subscriptionFailureMessage = (status: number): string => {
  if (status === 400) {
    return '入力内容が正しくありません。配信時刻は 0〜23 時、タイムゾーンは IANA の名前で指定してください';
  }
  if (status === 401 || status === 403) return forbiddenMessage;
  return 'ダイジェストの設定を保存できませんでした';
};

const addTopicFailureMessage = (status: number): string => {
  if (status === 400) return 'トピックの名前と説明を入力してください';
  if (status === 401 || status === 403) return forbiddenMessage;
  return 'トピックを追加できませんでした';
};

const changeTopicFailureMessage = (status: number): string => {
  if (status === 404) return 'トピックが見つかりません。ページを読み込み直してください';
  if (status === 401 || status === 403) return forbiddenMessage;
  return 'トピックを変更できませんでした';
};

const pickTopic = (json: unknown): DigestTopicBody => (json as { topic: DigestTopicBody }).topic;

export const saveDigestSubscription = (
  subscription: DigestSubscriptionBody,
): Promise<DigestOutcome<DigestSubscriptionBody>> =>
  send(subscriptionPath, 'PUT', subscription, subscriptionFailureMessage, pickSubscription);

export const addDigestTopic = (topic: NewDigestTopic): Promise<DigestOutcome<DigestTopicBody>> =>
  send(topicsPath, 'POST', topic, addTopicFailureMessage, pickTopic);

export const changeDigestTopicEnabled = (
  topicKey: string,
  enabled: boolean,
): Promise<DigestOutcome<DigestTopicBody>> =>
  send(`${topicsPath}/${encodeURIComponent(topicKey)}`, 'PATCH', { enabled }, changeTopicFailureMessage, pickTopic);
