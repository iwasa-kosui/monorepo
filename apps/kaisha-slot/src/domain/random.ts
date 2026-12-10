/** 0 以上 1 未満の数を返す関数。テストでは固定値を返す関数に差し替える。 */
export type RandomSource = () => number;

export const pickRandom = <T>(items: readonly [T, ...T[]], random: RandomSource): T => {
  const index = Math.floor(random() * items.length);
  // random が範囲外の値を返しても、必ず要素を返す
  return items[index] ?? items[0];
};
