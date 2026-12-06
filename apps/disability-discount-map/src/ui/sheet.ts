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

/** 取っ手を押したときの次の位置。広げていき、いちばん広げたら畳む */
export const cycle = (snap: Snap): Snap => (snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek');
