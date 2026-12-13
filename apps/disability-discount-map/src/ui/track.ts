import type { AnalyticsEvent } from '../analytics/event.ts';

type PrivacyNavigator = Navigator & Readonly<{ globalPrivacyControl?: boolean }>;

/** 追跡を断る設定（Do Not Track・Global Privacy Control）の端末からは送らない */
const optedOut = (): boolean => {
  const nav = navigator as PrivacyNavigator;
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
};

/**
 * 操作を 1 件、数えるために送る。画面の動きを止めないよう、失敗しても何もしない。
 * 送るのは操作の中身だけで、利用者や端末を見分けるものは付けない
 */
export const track = (event: AnalyticsEvent): void => {
  if (import.meta.env.DEV) return;
  try {
    if (optedOut()) return;
    navigator.sendBeacon('/api/events', JSON.stringify(event));
  } catch {
    // 計測できなくても画面は使えるようにする
  }
};
