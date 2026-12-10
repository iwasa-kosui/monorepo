/**
 * リールの角度と絵柄の対応。
 * 絵柄はリールの円周に等間隔で並び、角度が増えると正面の絵柄は上から下へ流れる。
 */
const TAU = Math.PI * 2;

export const stepOf = (count: number): number => TAU / count;

/** 絵柄 index が正面の中央に来る角度（0 以上 2π 未満） */
export const angleOfSymbol = (index: number, count: number): number => TAU * (1 - (index + 0.5) / count);

/** その角度で正面の中央にいちばん近い絵柄の番号 */
export const symbolIndexAt = (angle: number, count: number): number => {
  const raw = Math.round(count - 0.5 - angle / stepOf(count));
  return ((raw % count) + count) % count;
};

/**
 * いまの角度より先で、絵柄が正面の中央にぴったり止まる最初の角度。
 * slip は止めるまでに最低限すべらせる量で、単位は絵柄の数。
 */
export const nextStopAngle = (angle: number, count: number, slip = 0.35): number => {
  const step = stepOf(count);
  return (Math.ceil(angle / step - 0.5 + slip) + 0.5) * step;
};
