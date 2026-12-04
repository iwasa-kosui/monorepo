const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const formatDelay = (delayMs: number): string => {
  if (delayMs < MINUTE_MS) return `${Math.floor(delayMs / SECOND_MS)}秒`;
  if (delayMs < HOUR_MS) return `${Math.floor(delayMs / MINUTE_MS)}分`;
  if (delayMs < DAY_MS) {
    const minutes = Math.floor((delayMs % HOUR_MS) / MINUTE_MS);
    return `${Math.floor(delayMs / HOUR_MS)}時間${minutes === 0 ? '' : `${minutes}分`}`;
  }
  const hours = Math.floor((delayMs % DAY_MS) / HOUR_MS);
  return `${Math.floor(delayMs / DAY_MS)}日${hours === 0 ? '' : `${hours}時間`}`;
};

export const pluginEventOperationTexts = {
  operationsHeading: 'イベントの運用状態',
  skipsHeading: '読み飛ばしの記録',
  handlerColumns: {
    handler: 'ハンドラ',
    confirmed: '確定位置',
    delay: '遅延',
    consecutiveFailures: '連続失敗回数',
    status: '処理状態',
  },
  skipColumns: {
    recordedAt: '記録日時',
    handler: 'ハンドラ',
    range: '読み飛ばした範囲',
    reason: '理由',
  },
  beforeDelivery: '配送開始前',
  waiting: '待機中',
  none: '-',
  inFlight: (since: string): string => `処理中（${since} から）`,
  skipRange: (from: string, to: string): string => `${from} から ${to} まで`,
  noSkips: '読み飛ばしの記録はありません',
  loadFailed: '運用状態を読み込めませんでした',
  pluginConsecutiveFailures: 'プラグインの連続失敗回数',
  skipReasons: {
    skippedByArchive: 'アーカイブによる読み飛ばし',
    skippedAfterConsecutiveFailures: '連続失敗による読み飛ばし',
  } as Readonly<Record<string, string>>,
} as const;

export const describeSkipReason = (reason: string): string => pluginEventOperationTexts.skipReasons[reason] ?? reason;
