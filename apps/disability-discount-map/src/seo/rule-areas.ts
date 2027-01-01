import type { PlaceIndex } from '../api/place-index.ts';
import type { Rule } from '../domain/rule.ts';
import type { RuleAreas } from './site.ts';

const MAX_AREAS = 3;

/** 「都道府県市区町村 町名」と都道府県から、細かい順に、多すぎない粒度の地域を選ぶ */
const labelOf = (
  places: readonly Readonly<{ area: string; prefecture?: string | undefined }>[],
): string | undefined => {
  const towns = new Set(places.map((p) => p.area));
  if (towns.size === 1) return [...towns][0];
  const cities = new Set(places.map((p) => p.area.split(' ')[0]!));
  if (cities.size <= MAX_AREAS) return [...cities].join('、');
  const prefectures = new Set(places.flatMap((p) => (p.prefecture === undefined ? [] : [p.prefecture])));
  return prefectures.size > 0 && prefectures.size <= MAX_AREAS ? [...prefectures].join('、') : undefined;
};

/**
 * 制度の題ごとに、使える場所の地域をまとめる。1 か所なら町名まで、多ければ市区町村か都道府県にし、
 * それも多ければ（全国のチェーンなど）載せない。場所のデータに無い制度は、ルールの位置の地域（placeAreas）を使う
 */
export const ruleAreas = (
  index: Pick<PlaceIndex, 'places' | 'discounts'>,
  rules: readonly Pick<Rule, 'id' | 'title'>[] = [],
  placeAreas: Readonly<Record<string, string>> = {},
): RuleAreas => {
  const found = new Map<string, { area: string; prefecture?: string | undefined }[]>();
  for (const { area, prefecture, discounts } of index.places) {
    if (area === undefined) continue;
    for (const i of discounts) {
      const d = index.discounts[i];
      if (d?.origin !== 'rule') continue;
      const places = found.get(d.source);
      if (places === undefined) found.set(d.source, [{ area, prefecture }]);
      else places.push({ area, prefecture });
    }
  }
  for (const r of rules) {
    const area = placeAreas[`rule/${r.id}`];
    if (area !== undefined && !found.has(r.title)) found.set(r.title, [{ area }]);
  }
  return new Map([...found].flatMap(([title, places]) => {
    const label = labelOf(places);
    return label === undefined ? [] : [[title, label] as const];
  }));
};
