// 台帳（施設とルール）と Overture Maps から、地図に出す場所のデータ（public/places.json）を作る。
// GitHub Actions で毎日このスクリプトを回し、できたファイルを Worker から返す。
// 使い方: pnpm build:places --overture <pnpm overture の出力> [--min <件数>]
//   --overture: 台帳の施設の位置・公式サイト・電話・住所を補い、チェーンの店を足す
//   --min: できた場所がこの数より少なければ失敗にする（取り出しの失敗で、空に近いデータを配らないため）
import { readFileSync, writeFileSync } from 'node:fs';

import { FACILITIES } from '../src/data/facilities.ts';
import { PLACE_AREAS } from '../src/data/place-areas.ts';
import { PLACE_PHOTOS } from '../src/data/place-photos.ts';
import { PLACE_ROUTES } from '../src/data/place-routes.ts';
import { Facility } from '../src/domain/facility.ts';
import { Overture, type OverturePlace } from '../src/domain/overture.ts';
import { Place, PLACES_ATTRIBUTION, type PlacesResponse } from '../src/domain/place.ts';
import { RULES } from '../src/domain/rules.ts';
import { reverseGeocode } from './reverse-geocoder.ts';

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const overtureIn = option('--overture');
const min = Number(option('--min') ?? 0);
if (overtureIn === undefined || !Number.isFinite(min)) {
  console.error('使い方: pnpm build:places --overture <ファイル> [--min <件数>]');
  process.exit(2);
}

/** pnpm overture の出力を読む。形の合わない行は捨てる */
const readOverture = (path: string): OverturePlace[] => {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as { places?: unknown };
  const list = Array.isArray(raw.places) ? raw.places : [];
  return list.flatMap((p) => {
    const parsed = Overture.schema.safeParse(p);
    return parsed.success ? [parsed.data] : [];
  });
};

const overture = readOverture(overtureIn);
console.log(`Overture の場所 ${overture.length} 件`);

/**
 * 地域が無い場所（pnpm areas のあとに Overture に増えた店など）の地域を、座標から求める。
 * 地域が無いと、市区町村の名前や都道府県で探せない。求められなくても、ほかの場所は配れるので止めない
 */
const fillMissingAreas = async (list: readonly Place[]): Promise<Place[]> => {
  const missing = list.filter((p) => p.area === undefined);
  console.log(`地域の無い場所 ${missing.length} 件の地域を座標から求める`);
  const areas = await reverseGeocode(missing).catch((e: unknown): Record<string, string> => {
    console.error(`地域を求められなかった: ${e instanceof Error ? e.message : String(e)}`);
    return {};
  });
  const rest = missing.filter((p) => areas[p.id] === undefined);
  if (rest.length > 0) {
    console.log(`地域が無いままの場所 ${rest.length} 件: ${rest.slice(0, 20).map((p) => p.id).join(' ')}`);
  }
  return Place.withAreas(list, areas);
};

const registered = Facility.toPlaces(FACILITIES, RULES);
const base = [...registered, ...Place.fromRuleLocations(RULES, registered)];
const located = await fillMissingAreas(
  Place.withAreas(Overture.supplement(base, overture, RULES), PLACE_AREAS, RULES),
);
const places = Place.withRoutes(Place.withPhotos(Place.withFullAddresses(located), PLACE_PHOTOS), PLACE_ROUTES);
console.log(`場所 ${places.length} 件（台帳の施設 ${registered.length} 件）`);
if (places.length < min) {
  console.error(`場所が ${places.length} 件しかない（${min} 件以上のはず）。取り出しに失敗した疑いがあるので書かない`);
  process.exit(1);
}

const outPath = new URL('../public/places.json', import.meta.url);
const body: PlacesResponse = { fetchedAt: new Date().toISOString(), attribution: PLACES_ATTRIBUTION, places };
writeFileSync(outPath, JSON.stringify(body) + '\n');
console.log(`${outPath.pathname} に書いた`);
