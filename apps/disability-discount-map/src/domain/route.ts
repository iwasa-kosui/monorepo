import { z } from 'zod';

import { distanceKm } from './geo.ts';

/** [緯度, 経度]。places.json を小さくするため、組で持つ */
const PointSchema = z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]);
export type RoutePoint = z.infer<typeof PointSchema>;

/** バスの路線の形。道のデータが途切れていることがあるので、線は 1 本とは限らない */
export const RouteSchema = z.array(z.array(PointSchema).min(2)).min(1);
export type Route = z.infer<typeof RouteSchema>;

const same = (a: RoutePoint | undefined, b: RoutePoint | undefined): boolean =>
  a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1];

/** 点から線分までの距離（m）。路線の長さなら、平面とみなしてよい */
const segmentDistance = (p: RoutePoint, a: RoutePoint, b: RoutePoint): number => {
  const ky = 111_320;
  const kx = ky * Math.cos((p[0] * Math.PI) / 180);
  const [ax, ay] = [(a[1] - p[1]) * kx, (a[0] - p[0]) * ky];
  const [dx, dy] = [(b[1] - a[1]) * kx, (b[0] - a[0]) * ky];
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len));
  return Math.hypot(ax + t * dx, ay + t * dy);
};

export const Route = {
  schema: RouteSchema,
  /** 走る順に並んだ道をつなぐ。道の向きは走る向きと限らないので、端が合うように裏返す。つながらなければ線を分ける */
  stitch: (ways: readonly (readonly RoutePoint[])[]): RoutePoint[][] => {
    const lines: RoutePoint[][] = [];
    let joined = 0;
    for (const way of ways) {
      if (way.length < 2) continue;
      const line = lines.at(-1);
      // 最初の道だけは、まだ向きが決まっていない
      if (line && joined === 1 && !same(line.at(-1), way[0]) && !same(line.at(-1), way.at(-1))) {
        if (same(line[0], way[0]) || same(line[0], way.at(-1))) line.reverse();
      }
      if (line && same(line.at(-1), way[0])) {
        line.push(...way.slice(1));
        joined++;
      } else if (line && same(line.at(-1), way.at(-1))) {
        line.push(...[...way].reverse().slice(1));
        joined++;
      } else {
        lines.push([...way]);
        joined = 1;
      }
    }
    return lines;
  },
  /** 線からのずれが tolerance（m）に収まる範囲で、点を減らす（Douglas-Peucker） */
  simplify: (line: readonly RoutePoint[], tolerance: number): RoutePoint[] => {
    const [first, last] = [line[0], line.at(-1)];
    if (first === undefined || last === undefined || line.length <= 2) return [...line];
    let far = 0;
    let max = 0;
    line.forEach((p, i) => {
      const d = segmentDistance(p, first, last);
      if (d > max) [far, max] = [i, d];
    });
    if (max <= tolerance) return [first, last];
    return [
      ...Route.simplify(line.slice(0, far + 1), tolerance).slice(0, -1),
      ...Route.simplify(line.slice(far), tolerance),
    ];
  },
  /** 路線の上の点のうち、その位置に一番近いもの。吹き出しを線の上に出すのに使う */
  nearest: (route: Route, at: Readonly<{ lat: number; lon: number }>): RoutePoint =>
    route.flat().reduce((best, p) =>
      distanceKm(at, { lat: p[0], lon: p[1] }) < distanceKm(at, { lat: best[0], lon: best[1] }) ? p : best
    ),
} as const;
