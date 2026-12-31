import { describe, expect, it } from 'vitest';

import { FACILITIES } from '../data/facilities.ts';
import { PLACE_ROUTES } from '../data/place-routes.ts';
import { Place } from './place.ts';
import { Route, type RoutePoint } from './route.ts';
import { placesBounds } from './search.ts';

const a: RoutePoint = [35, 137];
const b: RoutePoint = [35, 137.01];
const c: RoutePoint = [35, 137.02];
const d: RoutePoint = [35.01, 137.02];

describe('Route.stitch', () => {
  it('逆向きの道は裏返してつなぐ', () => {
    expect(Route.stitch([[a, b], [c, b], [c, d]])).toEqual([[a, b, c, d]]);
  });
  it('最初の道が逆向きなら、最初の道を裏返す', () => {
    expect(Route.stitch([[b, a], [b, c]])).toEqual([[a, b, c]]);
  });
  it('つながらない道は別の線にする', () => {
    expect(Route.stitch([[a, b], [c, d]])).toEqual([[a, b], [c, d]]);
  });
});

describe('Route.simplify', () => {
  it('まっすぐな所の点は減らし、曲がり角は残す', () => {
    expect(Route.simplify([a, b, c, d], 5)).toEqual([a, c, d]);
  });
  it('出発点に戻る路線でも形が残る', () => {
    expect(Route.simplify([a, c, d, a], 5)).toEqual([a, c, d, a]);
  });
});

describe('PLACE_ROUTES', () => {
  it('形は正しく、台帳の施設のもの', () => {
    const ids = new Set<string>(FACILITIES.map((f) => f.id));
    for (const [id, route] of Object.entries(PLACE_ROUTES)) {
      expect(ids.has(id), id).toBe(true);
      expect(Route.schema.safeParse(route).success, id).toBe(true);
    }
  });
});

describe('Place.withRoutes', () => {
  it('路線の形を付け、位置を路線の上に移す', () => {
    const place = Place.schema.parse({
      id: 'relation/1',
      name: 'テスト線',
      hasName: true,
      lat: 35.001,
      lon: 137.011,
      genre: 'transport',
      discounts: [{ target: 'disabled', free: true, label: '無料', source: 'test', origin: 'osm' }],
    });
    const [routed] = Place.withRoutes([place], { 'relation/1': [[a, b, c, d]] });
    expect(routed).toMatchObject({ lat: 35, lon: 137.01, route: [[a, b, c, d]] });
    expect(Place.withRoutes([place], {})).toEqual([place]);
    expect(placesBounds([routed!])).toEqual({ south: 35, west: 137, north: 35.01, east: 137.02 });
  });
});
