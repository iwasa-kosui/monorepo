import { Place, type PlacesResponse } from '../domain/place.ts';
import { Rule } from '../domain/rule.ts';

/** API のテストで使う場所。ルールの位置から作る */
const rule = (over: Record<string, unknown>) =>
  Rule.schema.parse({
    id: 'r',
    title: 'テストの割引',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳またはミライロIDの提示',
    sourceUrl: 'https://example.com/',
    checkedAt: '2026-12-06',
    match: { names: [], brands: [], osmFilter: null },
    ...over,
  });

export const place = (
  id: string,
  name: string,
  area: string,
  over: Record<string, unknown>,
  lat: number,
  lon: number,
): Place => {
  const r = rule({ id, title: `${name}の障害者割引`, ...over });
  const [p] = Place.withAreas(
    Place.fromRuleLocations([{ ...r, match: { ...r.match, names: [name] }, location: { lat, lon } }], []),
    { [`rule/${id}`]: area },
  );
  return p!;
};

export const UENO = place('ueno', '上野の森美術館', '東京都台東区 上野公園', {}, 35.7126, 139.7745);
export const CINEMA = place(
  'cinema',
  '立川シネマ',
  '東京都立川市 曙町',
  { genre: 'culture', disabled: '1000円', assistant: null, conditions: '障害者手帳の提示' },
  35.7,
  139.41,
);
export const AQUARIUM = place(
  'aquarium',
  '大阪の水族館',
  '大阪府大阪市港区 海岸通',
  { genre: 'leisure', category: 'aquarium', disabled: '半額', assistant: '1名半額', eligibility: 'residents' },
  34.6545,
  135.4289,
);
export const KARAOKE = {
  ...place('karaoke', 'カラオケ上野', '東京都台東区 上野', { genre: 'karaoke' }, 35.71, 139.775),
  chain: true,
};

export const RESPONSE: PlacesResponse = {
  fetchedAt: '2026-12-15T00:00:00.000Z',
  attribution: 'テストの出典',
  places: [UENO, CINEMA, AQUARIUM, KARAOKE],
};
