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

const skipReasonLabels: Readonly<Record<string, string>> = {
  skippedByArchive: 'アーカイブによる読み飛ばし',
};

export const describeSkipReason = (reason: string): string => skipReasonLabels[reason] ?? reason;
