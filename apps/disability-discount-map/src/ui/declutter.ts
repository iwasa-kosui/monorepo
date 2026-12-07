/**
 * 地図のマーカーを、アイコンと値札を出す「full」と、小さな点だけの「dot」に分ける。
 * すべてを同じ大きさで出すと重なって読めないので、間が空いている場所だけ大きく出し、
 * 近くにもう大きく出した場所があるものは点にする（Google マップの大小のピンと同じ考え方）
 */
export type Tier = 'full' | 'dot';

export type Point = Readonly<{ id: string; x: number; y: number }>;

/**
 * @param points 優先する順に並べた場所の、その縮尺での画面上の位置（px）
 * @param spacing 大きく出す場所どうしをこれだけ離す（px）。0 以下ならすべて大きく出す
 */
export const declutter = (points: readonly Point[], spacing: number): Map<string, Tier> => {
  const tiers = new Map<string, Tier>();
  if (spacing <= 0) {
    for (const p of points) tiers.set(p.id, 'full');
    return tiers;
  }
  // 近くの場所だけを調べられるよう、spacing の大きさのマス目に入れておく
  const grid = new Map<string, Point[]>();
  for (const p of points) {
    const cx = Math.floor(p.x / spacing);
    const cy = Math.floor(p.y / spacing);
    let crowded = false;
    for (let dx = -1; dx <= 1 && !crowded; dx++) {
      for (let dy = -1; dy <= 1 && !crowded; dy++) {
        crowded = (grid.get(`${cx + dx},${cy + dy}`) ?? []).some((q) =>
          Math.abs(q.x - p.x) < spacing && Math.abs(q.y - p.y) < spacing
        );
      }
    }
    tiers.set(p.id, crowded ? 'dot' : 'full');
    if (crowded) continue;
    const key = `${cx},${cy}`;
    const cell = grid.get(key);
    if (cell) cell.push(p);
    else grid.set(key, [p]);
  }
  return tiers;
};

/** 並びを決めるための、文字列から決まる数（同じ ID なら毎回同じ値） */
export const stableHash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
