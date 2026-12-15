/**
 * スマホで一覧を載せるボトムシートの止まる位置。
 * - peek: 件数・検索・ジャンルだけ見せて、地図を広く使う
 * - half: 地図と一覧を半分ずつ
 * - full: 一覧を画面いっぱいに
 */
export type Snap = 'peek' | 'half' | 'full';

export const SNAPS: readonly Snap[] = ['peek', 'half', 'full'];

/** 各位置でシートが見えている高さ（px） */
export type SnapHeights = Readonly<Record<Snap, number>>;

export const snapHeights = (container: number, peek: number): SnapHeights => {
  const full = Math.max(container, 0);
  const p = Math.min(Math.max(peek, 0), full);
  return { peek: p, half: Math.max(p, Math.round(full * 0.5)), full };
};

/** この速さ（px/ms）より速く払ったら、近さによらず払った向きの次の位置へ送る */
const FLICK = 0.4;

/**
 * 指を離したときに止まる位置を決める。
 * @param height 離したときに見えている高さ
 * @param velocity シートが伸びる向きを正とした速さ（px/ms）
 */
export const settle = (heights: SnapHeights, height: number, velocity: number): Snap => {
  if (velocity > FLICK) return SNAPS.find((s) => heights[s] > height + 1) ?? 'full';
  if (velocity < -FLICK) return [...SNAPS].reverse().find((s) => heights[s] < height - 1) ?? 'peek';
  return SNAPS.reduce((best, s) => (Math.abs(heights[s] - height) < Math.abs(heights[best] - height) ? s : best));
};

/**
 * 指で引いた量を、シートの高さと一覧のスクロール量に分ける。
 * シートを広げきってもまだ引き上げているぶんは、一覧のスクロールに回す（同じ指の操作のまま一覧を読み進められるように）。
 * @param wanted 指の動きのとおりならシートが見えているはずの高さ
 * @param scroll0 シートを動かし始めたときの一覧のスクロール量
 */
export const splitDrag = (heights: SnapHeights, wanted: number, scroll0: number) => ({
  height: Math.min(Math.max(wanted, heights.peek), heights.full),
  scroll: scroll0 + Math.max(wanted - heights.full, 0),
});

/** 取っ手を押したときの次の位置。広げていき、いちばん広げたら畳む */
export const cycle = (snap: Snap): Snap => (snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek');

/** 場所の詳細パネルを、半分に出すときの高さの上限（入れ物に対する割合） */
const DETAIL_HALF_RATIO = 0.6;

/**
 * 場所の詳細パネルの止まる位置。settle にそのまま渡せるよう、peek は「閉じる」（高さ 0）にあてる。
 * @param content 中身をすべて見せるのに要る高さ
 * @param container 入れ物の高さ
 * @param topInset 広げきっても覆わない、入れ物の上端からの高さ（検索バーの下まで）
 */
export const detailHeights = (content: number, container: number, topInset: number): SnapHeights => {
  const full = Math.max(container - topInset, 0);
  const half = Math.min(Math.max(content, 0), Math.round(container * DETAIL_HALF_RATIO), full);
  return { peek: 0, half, full };
};
