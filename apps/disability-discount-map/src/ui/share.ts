import type { Place } from '../domain/place.ts';
import { track } from './track.ts';

/** 共有した場所を開くための URL の検索パラメーター */
const PARAM = 'place';

/** その場所を選んだ状態で開く URL。ほかの検索パラメーターとハッシュは落とす */
export const placeUrl = (placeId: string, base: string): string => {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set(PARAM, placeId);
  return url.toString();
};

/** URL で指定された場所の ID。無ければ undefined */
export const placeIdFromUrl = (href: string): string | undefined => {
  const id = new URL(href).searchParams.get(PARAM);
  return id === null || id === '' ? undefined : id;
};

/** アドレスバーの URL を、選んでいる場所に合わせる（履歴は増やさない） */
export const syncPlaceUrl = (placeId: string | undefined): void => {
  const href = placeId === undefined ? withoutPlace(window.location.href) : placeUrl(placeId, window.location.href);
  if (href !== window.location.href) window.history.replaceState(window.history.state, '', href);
};

const withoutPlace = (href: string): string => {
  const url = new URL(href);
  url.searchParams.delete(PARAM);
  return url.toString();
};

export type ShareResult = 'shared' | 'copied' | 'cancelled';

/** 端末の共有シートで共有する。使えなければ URL をクリップボードにコピーする */
export const sharePlace = async (place: Place): Promise<ShareResult> => {
  const result = await shareOrCopy(place);
  track({ type: 'share', placeId: place.id, result });
  return result;
};

const shareOrCopy = async (place: Place): Promise<ShareResult> => {
  const url = placeUrl(place.id, window.location.href);
  const data = { title: place.name, text: `${place.name}（障害者割引マップ）`, url };
  if (typeof navigator.share === 'function' && (navigator.canShare?.(data) ?? true)) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // 共有シートが使えなかったときはコピーに切り替える
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
};
