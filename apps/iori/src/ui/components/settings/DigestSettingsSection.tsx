import { useEffect, useState } from 'hono/jsx';

import {
  addDigestTopic,
  changeDigestTopicEnabled,
  DELIVERY_HOURS,
  type DigestSubscriptionBody,
  type DigestTopicBody,
  fetchDigestSubscriptionOrThrow,
  fetchDigestTopicsOrThrow,
  formatDeliveryHour,
  type NewDigestTopic,
  saveDigestSubscription,
  timeZoneOptions,
} from '../../api/digestSettings.ts';
import { fetchInstanceSettingsOrThrow, supportedTimeZones } from '../../api/instanceSettings.ts';
import { SettingsSection } from './SettingsSection.tsx';

type Props = Readonly<{
  subscription: DigestSubscriptionBody;
  isLoaded: boolean;
  loadFailed: boolean;
  isSaving: boolean;
  savedMessage: string | undefined;
  errorText: string | undefined;
  instanceTimeZone: string | undefined;
  timeZones: readonly string[];
  topics: readonly DigestTopicBody[];
  topicsLoaded: boolean;
  topicsLoadFailed: boolean;
  busyTopicKey: string | undefined;
  topicErrorText: string | undefined;
  newTopic: NewDigestTopic;
  isAddingTopic: boolean;
  onChange: (subscription: DigestSubscriptionBody) => void;
  onSave: () => void;
  onToggleTopic: (topicKey: string, enabled: boolean) => void;
  onNewTopicChange: (topic: NewDigestTopic) => void;
  onAddTopic: () => void;
}>;

const emptySubscription: DigestSubscriptionBody = { enabled: false, deliveryHour: 6, timeZone: null };
const emptyNewTopic: NewDigestTopic = { name: '', description: '' };

const inputClass =
  'w-full px-4 py-2 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset';
const labelClass = 'block text-sm font-medium text-charcoal dark:text-gray-200 mb-1';
const cardClass = 'bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-4 mb-4';
const buttonClass =
  'px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]';

const instanceTimeZoneLabel = (instanceTimeZone: string | undefined): string =>
  instanceTimeZone === undefined
    ? 'インスタンスの設定に従う'
    : `インスタンスの設定に従う（${instanceTimeZone}）`;

export const DigestSettingsView = (
  {
    subscription,
    isLoaded,
    loadFailed,
    isSaving,
    savedMessage,
    errorText,
    instanceTimeZone,
    timeZones,
    topics,
    topicsLoaded,
    topicsLoadFailed,
    busyTopicKey,
    topicErrorText,
    newTopic,
    isAddingTopic,
    onChange,
    onSave,
    onToggleTopic,
    onNewTopicChange,
    onAddTopic,
  }: Props,
) => {
  const formDisabled = !isLoaded || isSaving;
  const topicFormDisabled = !topicsLoaded || isAddingTopic;
  const canAddTopic = newTopic.name.trim() !== '' && newTopic.description.trim() !== '';
  return (
    <SettingsSection id='digest' title='ダイジェスト'>
      <div class={cardClass}>
        <p class='text-sm text-charcoal-light dark:text-gray-400'>
          毎日のダイジェストを受け取るかどうかと、配信する時刻を設定します。
        </p>
        {loadFailed && (
          <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
            設定を読み込めませんでした
          </p>
        )}
        <label class='flex items-center gap-2 text-sm text-charcoal dark:text-gray-200'>
          <input
            id='settings-digest-enabled'
            type='checkbox'
            checked={subscription.enabled}
            disabled={formDisabled}
            onChange={(e: Event) =>
              onChange({ ...subscription, enabled: (e.currentTarget as HTMLInputElement).checked })}
          />
          毎日のダイジェストを受け取る
        </label>
        <div>
          <label for='settings-digest-hour' class={labelClass}>配信時刻</label>
          <select
            id='settings-digest-hour'
            disabled={formDisabled}
            onChange={(e: Event) =>
              onChange({ ...subscription, deliveryHour: Number((e.currentTarget as HTMLSelectElement).value) })}
            class={inputClass}
          >
            {DELIVERY_HOURS.map((hour) => (
              <option key={hour} value={String(hour)} selected={hour === subscription.deliveryHour}>
                {formatDeliveryHour(hour)}
              </option>
            ))}
          </select>
          <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1'>
            選んだ時刻に、自分のタイムゾーンで配信します。
          </p>
        </div>
        <div>
          <label for='settings-digest-time-zone' class={labelClass}>タイムゾーン</label>
          <select
            id='settings-digest-time-zone'
            disabled={formDisabled}
            onChange={(e: Event) => {
              const value = (e.currentTarget as HTMLSelectElement).value;
              onChange({ ...subscription, timeZone: value === '' ? null : value });
            }}
            class={inputClass}
          >
            <option value='' selected={subscription.timeZone === null}>
              {instanceTimeZoneLabel(instanceTimeZone)}
            </option>
            {timeZoneOptions(timeZones, subscription.timeZone).map((timeZone) => (
              <option key={timeZone} value={timeZone} selected={timeZone === subscription.timeZone}>
                {timeZone}
              </option>
            ))}
          </select>
        </div>
        {errorText !== undefined && (
          <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
        )}
        {savedMessage !== undefined && <p role='status' class='text-sage-dark dark:text-sage text-sm'>{savedMessage}
        </p>}
        <div class='flex justify-end'>
          <button id='settings-digest-save' type='button' disabled={formDisabled} onClick={onSave} class={buttonClass}>
            {isSaving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
      <div class={cardClass}>
        <h3 class='text-sm font-semibold text-charcoal dark:text-white'>トピック</h3>
        <p class='text-sm text-charcoal-light dark:text-gray-400'>
          ダイジェストにまとめる話題を選びます。無効にしたトピックは、ダイジェストに含まれません。
        </p>
        {topicsLoadFailed && (
          <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>
            トピックを読み込めませんでした
          </p>
        )}
        {topicsLoaded && topics.length === 0 && (
          <p class='text-sm text-charcoal-light dark:text-gray-400'>トピックはまだありません。</p>
        )}
        <ul class='space-y-3'>
          {topics.map((topic) => (
            <li key={topic.topicKey}>
              <label class='flex items-center gap-2 text-sm font-medium text-charcoal dark:text-gray-200'>
                <input
                  type='checkbox'
                  checked={topic.enabled}
                  disabled={busyTopicKey !== undefined}
                  onChange={(e: Event) => onToggleTopic(topic.topicKey, (e.currentTarget as HTMLInputElement).checked)}
                />
                {topic.name}
              </label>
              <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1 ml-6'>{topic.description}</p>
            </li>
          ))}
        </ul>
        {topicErrorText !== undefined && (
          <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{topicErrorText}</p>
        )}
        <div class='space-y-3 pt-2'>
          <div>
            <label for='settings-digest-topic-name' class={labelClass}>トピックの名前</label>
            <input
              id='settings-digest-topic-name'
              type='text'
              value={newTopic.name}
              disabled={topicFormDisabled}
              onInput={(e: Event) => onNewTopicChange({ ...newTopic, name: (e.target as HTMLInputElement).value })}
              class={inputClass}
            />
          </div>
          <div>
            <label for='settings-digest-topic-description' class={labelClass}>トピックの説明</label>
            <textarea
              id='settings-digest-topic-description'
              value={newTopic.description}
              rows={3}
              disabled={topicFormDisabled}
              onInput={(e: Event) =>
                onNewTopicChange({ ...newTopic, description: (e.target as HTMLTextAreaElement).value })}
              class={`${inputClass} resize-y`}
            />
            <p class='text-xs text-charcoal-light dark:text-gray-400 mt-1'>
              どのような記事をこのトピックにまとめるかを書きます。
            </p>
          </div>
          <div class='flex justify-end'>
            <button
              id='settings-digest-topic-add'
              type='button'
              disabled={topicFormDisabled || !canAddTopic}
              onClick={onAddTopic}
              class={buttonClass}
            >
              {isAddingTopic ? '追加中...' : 'トピックを追加'}
            </button>
          </div>
        </div>
      </div>
    </SettingsSection>
  );
};

export const DigestSettingsSection = () => {
  const [subscription, setSubscription] = useState<DigestSubscriptionBody>(emptySubscription);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);
  const [instanceTimeZone, setInstanceTimeZone] = useState<string | undefined>(undefined);
  const [topics, setTopics] = useState<readonly DigestTopicBody[]>([]);
  const [topicsLoaded, setTopicsLoaded] = useState(false);
  const [topicsLoadFailed, setTopicsLoadFailed] = useState(false);
  const [busyTopicKey, setBusyTopicKey] = useState<string | undefined>(undefined);
  const [topicErrorText, setTopicErrorText] = useState<string | undefined>(undefined);
  const [newTopic, setNewTopic] = useState<NewDigestTopic>(emptyNewTopic);
  const [isAddingTopic, setIsAddingTopic] = useState(false);

  useEffect(() => {
    fetchDigestSubscriptionOrThrow().then(
      (loaded) => {
        setSubscription(loaded);
        setIsLoaded(true);
      },
      () => setLoadFailed(true),
    );
    fetchDigestTopicsOrThrow().then(
      (loaded) => {
        setTopics(loaded);
        setTopicsLoaded(true);
      },
      () => setTopicsLoadFailed(true),
    );
    fetchInstanceSettingsOrThrow().then(
      (instance) => setInstanceTimeZone(instance.timeZone),
      () => setInstanceTimeZone(undefined),
    );
  }, []);

  const handleChange = (next: DigestSubscriptionBody) => {
    setSubscription(next);
    setSavedMessage(undefined);
    setErrorText(undefined);
  };

  const handleSave = async () => {
    if (isSaving || !isLoaded) return;
    setIsSaving(true);
    setSavedMessage(undefined);
    setErrorText(undefined);
    const outcome = await saveDigestSubscription(subscription);
    setIsSaving(false);
    if (outcome.ok) {
      setSubscription(outcome.value);
      setSavedMessage('保存しました');
    } else {
      setErrorText(outcome.message);
    }
  };

  const handleToggleTopic = async (topicKey: string, enabled: boolean) => {
    if (busyTopicKey !== undefined) return;
    setBusyTopicKey(topicKey);
    setTopicErrorText(undefined);
    const outcome = await changeDigestTopicEnabled(topicKey, enabled);
    setBusyTopicKey(undefined);
    if (outcome.ok) {
      setTopics((current) => current.map((topic) => topic.topicKey === topicKey ? outcome.value : topic));
    } else {
      setTopicErrorText(outcome.message);
      setTopics((current) => [...current]);
    }
  };

  const handleNewTopicChange = (next: NewDigestTopic) => {
    setNewTopic(next);
    setTopicErrorText(undefined);
  };

  const handleAddTopic = async () => {
    if (isAddingTopic || !topicsLoaded) return;
    setIsAddingTopic(true);
    setTopicErrorText(undefined);
    const outcome = await addDigestTopic({ name: newTopic.name.trim(), description: newTopic.description.trim() });
    setIsAddingTopic(false);
    if (outcome.ok) {
      setTopics((current) => [...current, outcome.value]);
      setNewTopic(emptyNewTopic);
    } else {
      setTopicErrorText(outcome.message);
    }
  };

  return (
    <DigestSettingsView
      subscription={subscription}
      isLoaded={isLoaded}
      loadFailed={loadFailed}
      isSaving={isSaving}
      savedMessage={savedMessage}
      errorText={errorText}
      instanceTimeZone={instanceTimeZone}
      timeZones={supportedTimeZones()}
      topics={topics}
      topicsLoaded={topicsLoaded}
      topicsLoadFailed={topicsLoadFailed}
      busyTopicKey={busyTopicKey}
      topicErrorText={topicErrorText}
      newTopic={newTopic}
      isAddingTopic={isAddingTopic}
      onChange={handleChange}
      onSave={handleSave}
      onToggleTopic={handleToggleTopic}
      onNewTopicChange={handleNewTopicChange}
      onAddTopic={handleAddTopic}
    />
  );
};
